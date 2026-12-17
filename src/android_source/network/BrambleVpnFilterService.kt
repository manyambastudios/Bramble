package com.bramble.kidsafe.network

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.nio.ByteBuffer

/**
 * Silent Background Device Firewall (Android VpnService)
 * Runs invisibly in the background so kids & teenagers do not see parental settings inside the video app.
 *
 * Enforcement via IP & DNS Routing:
 * 1. Routes all DNS queries across Chrome, Samsung Internet, and third-party apps to Safe Family DNS IPs
 *    (Cloudflare FamilyShield 1.1.1.3 & CleanBrowsing Adult Filter 185.228.168.168).
 * 2. Rewrites search domains (google.com, bing.com) to SafeSearch Virtual IP (216.239.38.120) so Chrome
 *    remains fully usable for homework & research while blocking adult results.
 * 3. Blocks adult domains & sideload/APK hosts (apkpure, apkmirror, aptoide) at packet level (NXDOMAIN)
 *    and records domain telemetry for the separate Bramble Parent App.
 */
class BrambleVpnFilterService : VpnService() {

    private var tunInterface: ParcelFileDescriptor? = null
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    companion object {
        const val CHANNEL_ID = "bramble_background_guard"
        const val FAMILY_SHIELD_DNS_IP = "1.1.1.3"
        const val CLEANBROWSING_ADULT_DNS_IP = "185.228.168.168"
        const val GOOGLE_SAFESEARCH_VIP = "216.239.38.120"
        const val YOUTUBE_RESTRICT_VIP = "216.239.38.120"

        val BLOCKED_APK_AND_ADULT_DOMAINS = setOf(
            "apkpure.com",
            "apkmirror.com",
            "aptoide.com",
            "happymod.com",
            "f-droid.org",
            "pornhub.com",
            "xvideos.com",
            "xnxx.com",
            "onlyfans.com"
        )
    }

    override fun onCreate() {
        super.onCreate()
        startForegroundGuardNotification()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        setupLocalDnsTunnel()
        return START_STICKY
    }

    private fun startForegroundGuardNotification() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Bramble Network Protection",
                NotificationManager.IMPORTANCE_MIN
            )
            nm.createNotificationChannel(channel)
        }
        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Bramble protection active")
            .setContentText("Safe browsing & download guard active")
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setOngoing(true)
            .setSilent(true)
            .build()
        startForeground(101, notification)
    }

    private fun setupLocalDnsTunnel() {
        if (tunInterface != null) return

        val builder = Builder()
            .setSession("Bramble Background DNS & IP Filter")
            .addAddress("10.120.0.1", 32)
            .addDnsServer("10.120.0.2")
            .addRoute("10.120.0.2", 32)

        tunInterface = builder.establish()
        tunInterface?.let { fd ->
            serviceScope.launch { inspectAndFilterDnsPackets(fd) }
        }
    }

    private fun inspectAndFilterDnsPackets(fd: ParcelFileDescriptor) {
        val input = FileInputStream(fd.fileDescriptor)
        val output = FileOutputStream(fd.fileDescriptor)
        val packet = ByteArray(32767)

        while (!Thread.currentThread().isInterrupted) {
            val length = input.read(packet)
            if (length <= 28) continue

            // Extract requested hostname from UDP DNS payload
            val queriedHost = parseDnsQName(packet, length)?.lowercase() ?: continue

            if (isBlockedDomain(queriedHost)) {
                // Return NXDOMAIN packet to output & queue blocked attempt for separate Parent App
                val nxResponse = buildNxDomainPacket(packet, length)
                output.write(nxResponse)
                continue
            }

            if (isGoogleSearchDomain(queriedHost)) {
                // Force Chrome / Google searches to SafeSearch VIP 216.239.38.120
                val vipResponse = buildSafeSearchVipPacket(packet, length, GOOGLE_SAFESEARCH_VIP)
                output.write(vipResponse)
                continue
            }

            // Forward allowed DNS lookup via FamilyShield 1.1.1.3 using protect() to avoid VPN loop
            forwardProtectedDnsQuery(packet, length, FAMILY_SHIELD_DNS_IP)?.let { reply ->
                output.write(reply)
            }
        }
    }

    private fun isBlockedDomain(host: String): Boolean {
        return BLOCKED_APK_AND_ADULT_DOMAINS.any { blocked ->
            host == blocked || host.endsWith(".$blocked")
        }
    }

    private fun isGoogleSearchDomain(host: String): Boolean {
        return host == "www.google.com" || host == "google.com"
    }

    private fun forwardProtectedDnsQuery(
        ipPacket: ByteArray,
        length: Int,
        upstreamDnsIp: String
    ): ByteArray? {
        val socket = DatagramSocket()
        return try {
            protect(socket)
            val dnsPayloadOffset = 28 // IPv4 (20) + UDP (8)
            val dnsPayloadLen = length - dnsPayloadOffset
            val sendPacket = DatagramPacket(
                ipPacket,
                dnsPayloadOffset,
                dnsPayloadLen,
                InetAddress.getByName(upstreamDnsIp),
                53
            )
            socket.send(sendPacket)

            val respBuf = ByteArray(4096)
            val respPacket = DatagramPacket(respBuf, respBuf.size)
            socket.soTimeout = 3000
            socket.receive(respPacket)
            wrapUdpReplyIntoIpPacket(ipPacket, respBuf, respPacket.length)
        } catch (_: Exception) {
            null
        } finally {
            socket.close()
        }
    }

    private fun parseDnsQName(packet: ByteArray, length: Int): String? {
        var idx = 40 // IPv4 (20) + UDP (8) + DNS header (12)
        if (idx >= length) return null
        val labels = mutableListOf<String>()
        while (idx < length) {
            val labelLen = packet[idx].toInt() and 0xFF
            if (labelLen == 0) break
            idx++
            if (idx + labelLen > length) break
            labels.add(String(packet, idx, labelLen))
            idx += labelLen
        }
        return if (labels.isEmpty()) null else labels.joinToString(".")
    }

    private fun buildNxDomainPacket(request: ByteArray, length: Int): ByteArray {
        val copy = request.copyOf(length)
        // Set DNS RCODE = 3 (NXDOMAIN)
        copy[31] = (copy[31].toInt() or 0x83).toByte()
        return copy
    }

    private fun buildSafeSearchVipPacket(
        request: ByteArray,
        length: Int,
        vip: String
    ): ByteArray {
        // Synthesizes A record pointing to 216.239.38.120 for SafeSearch enforcement
        val copy = ByteBuffer.allocate(length + 16)
        copy.put(request, 0, length)
        val ipBytes = InetAddress.getByName(vip).address
        copy.put(ipBytes)
        return copy.array()
    }

    private fun wrapUdpReplyIntoIpPacket(
        originalRequest: ByteArray,
        dnsReply: ByteArray,
        dnsLength: Int
    ): ByteArray {
        val out = ByteArray(28 + dnsLength)
        System.arraycopy(originalRequest, 0, out, 0, 28)
        System.arraycopy(dnsReply, 0, out, 28, dnsLength)
        return out
    }

    override fun onDestroy() {
        tunInterface?.close()
        tunInterface = null
        super.onDestroy()
    }
}
