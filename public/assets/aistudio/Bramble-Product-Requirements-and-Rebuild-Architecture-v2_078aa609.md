# BRAMBLE
## Product Requirements & Rebuild Architecture — v2.0
**Decision update:** Support both Standard installation and Fully Managed (Device Owner) enrollment.
**Product split:** Bramble Kids is a native Android app. Bramble Parent is the web command centre.
**Status:** Architecture baseline for planning; platform feasibility and policy checks are release gates.

## 1. Executive decision
Bramble will no longer be treated as a web app attempting to provide device-level parental controls. The child-facing product will be rebuilt as a native Android application. Parents will manage the family through a separate web application.

- **Bramble Kids (Android):** child experience, video, browser, app access, screen time, local enforcement, pairing and device status.
- **Bramble Parent (Web):** family command centre, device enrolment, installed-app inventory, app rules, content rules, schedules, requests, reports and remote actions.
- **Bramble backend:** identity, family membership, device registry, policy storage, audit events, notifications and synchronisation.

The two enrollment modes have different capabilities. Standard installation must never be represented as having Device Owner powers.

## 2. Product goals
1. Give children a useful, normal-feeling Android experience within family-agreed boundaries.
2. Let parents discover installed apps and manage access to them.
3. Provide screen-time controls, advance warnings, schedules and per-app limits.
4. Provide a functional browser with ordinary search and navigation, subject to web safety rules.
5. Provide Bramble Videos as a curated multi-provider experience, subject to provider APIs and playback rules.
6. Apply policies locally and retain the last valid policy during temporary offline periods.
7. Explain restrictions without shaming children.
8. Make permissions, data collection, enforcement state and limitations transparent.

## 3. Product boundaries
### 3.1 Bramble Kids — native Android
Home; Videos; Browser; Apps; Screen time; Requests; Setup and pairing. The child experience uses a calm, simple interface and clearly explains restrictions and available requests.

### 3.2 Bramble Parent — web command centre
Family and child profiles; device enrolment and capability status; installed-app inventory; per-app rules; daily budgets and schedules; video providers and approved creators; browser rules; new-app notifications; reports; audit history; privacy and recovery settings.

### 3.3 Backend
Retain Supabase Auth, PostgreSQL, Row Level Security, Realtime and Edge Functions as the baseline. Use FCM for push/wake-up signals where appropriate. The backend stores desired policy; Android reports what it actually applied.

## 4. Android enrollment model — decision C
### Mode A: Standard installation
For an existing phone where the family installs Bramble Kids without fully managing or resetting the device.

Expected capabilities, subject to Android version, OEM behaviour, granted permissions and distribution policy:
- Pair the device to a family using a one-time enrollment flow.
- Request Usage Access for screen-time and foreground-app usage reporting.
- Discover installed apps to the extent permitted by Android package-visibility rules and approved declarations.
- Show app inventory with a completeness indicator.
- Apply Bramble-level rules and provide restriction guidance.
- Use overlays or restriction screens only where permission and platform behaviour allow.
- Use a local VPN only after explicit disclosure and consent, if approved for the distribution route.
- Cache valid rules locally and sync when connectivity returns.
- Detect newly installed packages where Android broadcasts and background rules permit; do not promise instant or tamper-proof quarantine.

**Standard-mode limitations:** It cannot reliably suspend or hide every other app as a system administrator; cannot guarantee that Bramble cannot be dismissed, disabled or uninstalled; overlays are not equivalent to system-level app suspension; inventory may be incomplete; kiosk mode and system-wide installation restrictions are not guaranteed.

### Mode B: Fully Managed / Device Owner
For a device provisioned through a supported Android Enterprise Device Owner process. This commonly requires provisioning during initial setup or after a factory reset; exact routes must be validated on target devices.

Additional capabilities, subject to Android Enterprise APIs and policy:
- Use DevicePolicyManager as device owner.
- Suspend supported apps through package suspension APIs.
- Hide supported packages where appropriate.
- Enforce supported app-installation and unknown-source restrictions.
- Configure a dedicated Bramble launcher / Lock Task experience where supported.
- Apply stronger uninstall and settings restrictions.

**Managed-mode limitations:** Device Owner is not granted by ordinary installation or Device Admin permission. Some system/emergency/OEM packages cannot or should not be suspended. Provisioning, distribution and recovery requirements must be tested and documented.

### Capability comparison
| Capability | Standard | Fully Managed |
|---|---|---|
| Pairing | Yes | Yes |
| Usage reporting | With Usage Access | Yes, subject to implementation |
| App inventory | Best-effort / policy-dependent | Broader managed inventory |
| Suspend other apps | Not guaranteed | Supported packages |
| Hide apps / kiosk | No reliable guarantee | Supported APIs / provisioning |
| Install restrictions | Limited detection | Stronger device policy |
| Offline enforcement | Cached, limited | Cached, stronger |

The Parent dashboard must show actual per-device capabilities. Use states such as **Synced, Pending sync, Partially applied, Permission needed, Offline, Unsupported** and **Managed**. Never show “Protected” when a device is offline or a policy has not been applied.

## 5. Installed-app inventory and control
This is a core feature.

1. On pairing, Bramble Kids scans the device within the visibility rules for its enrollment mode.
2. Inventory records package name, display label, version, app type where available, icon reference and observation timestamp.
3. Parent can search, sort and filter.
4. Parent can set Allowed, Blocked, Time limit, Allowed schedule or Always ask (where supported).
5. Newly observed apps create an event and, where supported, a parent review request.
6. Parent sees Enforced, Pending, Partially supported or Unsupported for each rule.
7. Child sees a clear explanation and can request access if enabled.
8. Device applies the latest valid policy locally and acknowledges its applied version and result.

Do not promise Standard mode can silently quarantine and prevent execution of every newly installed app. Strong app suspension belongs to managed mode where APIs support it.

## 6. Screen-time requirements
- Overall daily allowance and per-app/category limits.
- School, bedtime and custom schedules.
- Advance warnings before a limit ends (proposed defaults: 10 minutes and 2 minutes; parent-configurable).
- Calm countdown and rest screen.
- Parent-approved extension requests.
- Local usage accounting during temporary network loss.
- Daily and per-app summaries.
- Distinguish usage reporting from enforcement: accurate reporting does not imply the device can enforce a hard restriction.
- Do not claim Bramble powers off the phone. Restrict covered apps or enter a managed rest/lock experience to the extent supported by enrollment mode.

## 7. Bramble Browser
The Browser must be a functional native Android browsing experience, not a mock search page.

- Address bar accepts URLs and search terms.
- Configurable search provider and working search results.
- Back, forward, reload, tabs, bookmarks and history.
- Safe Browsing and secure navigation handling.
- Parent-managed allow/block lists and category rules.
- SafeSearch where supported by the chosen provider.
- Clear blocked-page explanation and parent review request.

**Filtering boundaries:** DNS/domain filtering blocks domains; it cannot reliably inspect every HTTPS page, search result or individual video. Keyword inspection inside arbitrary encrypted pages is not universal. Do not claim DNS filtering can inspect all content inside YouTube, TikTok or Instagram. Test redirects, subdomains, encrypted DNS, VPN conflicts and WebView updates.

## 8. Bramble Videos
Bramble Videos is a curated multi-provider experience, not a promise to clone the full YouTube, TikTok and Instagram apps.

- Unified browse/search across supported integrations.
- Source attribution on every item.
- Approved creators/channels and parent-configured rules.
- In-app playback only where the provider officially supports it.
- Continue watching, saved items and child requests, subject to provider terms.
- Local metadata cache; playback still requires network and provider availability.
- Graceful unavailable/unsupported states.

Provider constraints:
- **YouTube:** official APIs and player approach; respect quota, branding, ads, navigation and playback terms. Channel-index caching improves catalogue browsing but is not an unlimited catalogue.
- **TikTok and Instagram:** use only official APIs/embeds and features permitted for the app's use case. Do not promise a complete native feed, unrestricted discovery or arbitrary playback unless explicitly supported.
- Provider access, developer approval, child-directed use, age requirements and API terms are release gates.
- Never extract streams, reverse-engineer private APIs, remove provider ads or circumvent platform controls.

Metadata keyword rules are coarse signals, not reliable video understanding. Any future classification needs confidence thresholds, false-positive handling, parent review and transparent explanations.

## 9. Technical architecture
### Android child app
- Kotlin + Jetpack Compose + Material 3.
- Navigation Compose.
- Room for local policies, app inventory, cached metadata and queued events.
- WorkManager for deferred sync.
- DataStore for preferences and enrollment state.
- UsageStatsManager for usage reporting, with explicit special-access flow.
- DevicePolicyManager for Device Owner mode only.
- PackageManager for app inventory within visibility constraints.
- WebView for browser with Safe Browsing and strict navigation policy.
- Official provider player/embed integrations.
- FCM for push signals; local policy engine remains useful offline.
- A capability adapter reports what the device can actually enforce.

### Parent web app
- Next.js + React + TypeScript.
- Tailwind CSS; shadcn/ui + Radix UI.
- Lucide React; Motion.
- TanStack Query; React Hook Form + Zod.
- Recharts for usage summaries.

### Backend
- Supabase Auth and family membership.
- PostgreSQL with RLS on all family/device-owned tables.
- Edge Functions for trusted provider ingestion and privileged operations.
- Supabase Realtime for policy/state updates.
- FCM for wake-up and notification signals.
- Versioned device policies and explicit acknowledgements.
- Short-lived pairing credentials; never place reusable auth tokens in QR codes.
- Device-bound credentials stored using Android Keystore where appropriate.
- Audit log for policy changes, enrollment, permissions, inventory and enforcement outcomes.

### Policy synchronisation
1. Parent changes a rule.
2. Backend validates membership and scope.
3. Backend stores the new desired policy version.
4. Device receives a realtime/push signal and fetches authenticated policy.
5. Android validates and persists it in Room.
6. Local engine applies supported rules.
7. Device reports applied version, per-rule result and limitations.
8. Parent dashboard displays the actual state.
9. On reconnect, device reconciles missed versions and queued events.

Push is a wake-up hint, not the only delivery mechanism. The last valid local policy remains available offline.

## 10. Data model changes
Retain the original family, device, app rule, approved channel, cached video, blocked keyword and activity log concepts, but evolve them.

Add or formalise:
- `device_enrollments`: mode, provisioning state, created/consumed/expired timestamps, one-time token hash.
- `device_capabilities`: capability key, supported/granted/enforced state, reason, last checked.
- `device_policy_versions`: desired version, applied version, acknowledgement and result.
- `installed_apps`: device, package, label, version, app type, icon reference, observed timestamp.
- `app_policy_rules`: package, action, limit, schedule, enforcement mode and status.
- `usage_sessions` or aggregates: package, duration, local date and source.
- `website_rules`: domain/category, allow/block action, scope and priority.
- `video_providers`, `approved_creators`, `video_catalogue_items`.
- `content_review_requests`: child request, parent decision and reason.
- `device_events`: install observed, permission changed, policy applied, restriction result, offline/online.

Use RLS for family isolation. Device writes use device-bound credentials and narrowly scoped endpoints. Never embed the Supabase service-role key in Android.

## 11. Pairing and setup
### Parent
1. Create family and child profile.
2. Select Add Device.
3. Choose Standard or Fully Managed setup.
4. Generate short-lived, single-use pairing QR/code.
5. Show mode-specific instructions and capabilities.
6. Confirm identity and permissions/provisioning.
7. Review app inventory and configure initial rules.
8. Explain what the child can see and what data is shared.

### Standard device
1. Install Bramble Kids.
2. Pair with one-time code/QR.
3. Explain each permission when needed.
4. Grant Usage Access and optional VPN/overlay separately.
5. Run capability checks and show limitations.
6. Sync first policy and inventory.
7. Explain family rules to the child.

### Fully Managed device
1. Parent reviews provisioning consequences.
2. Provision through supported Device Owner / Android Enterprise flow.
3. Install/launch Bramble Kids as device policy controller.
4. Pair with one-time credential.
5. Apply and verify managed policies.
6. Configure Bramble launcher only if selected.
7. Provide parent-controlled recovery and unenrollment instructions.

## 12. Privacy, safety and distribution
- Minimise data; disclose app inventory, usage, browser rules and network filtering.
- Provide child-appropriate explanations of what parents can see.
- Use least-privilege permissions and request them only when needed.
- Provide clear pause, recovery and unenrollment models.
- Do not use AccessibilityService as an enforcement shortcut; any future use requires separate necessity and policy review.
- VPN use requires disclosure, explicit consent, secure implementation and distribution-policy review.
- Verify current Google Play package visibility, parental-control classification, Families policy, foreground-service, VPN and Device Owner requirements before release.
- Do not advertise capabilities that have not passed real-device tests.

## 13. Rebuild plan and exit gates
### Phase 0 — Feasibility spike
Validate both enrollment modes on a representative device matrix; prove package visibility, inventory, Device Owner app suspension, Standard-mode limitations, browser search/domain filtering and official video playback. Exit with a documented capability matrix and working proofs, not mockups.

### Phase 1 — Backend and pairing
Family/device/enrollment schema; secure one-time pairing; device credentials; versioned policy model; RLS and audit; parent and Android shells. Exit: a real device pairs and syncs a policy.

### Phase 2 — Apps and enforcement
Inventory, capability status, Parent app list/search, Standard best-effort controls, managed-mode suspension/hiding, install observation. Exit: real-device tests demonstrate each mode and unsupported states.

### Phase 3 — Screen time
Usage tracking, local aggregation, sync, budgets, schedules, warnings, rest state and extensions. Exit: tests across reboot, offline periods, timezone/day rollover and permission revocation.

### Phase 4 — Browser
Real search, tabs, history, bookmarks, SafeSearch where supported, website rules and blocked-page requests. Exit: real-site tests including redirects, HTTPS, subdomains, VPN conflicts and bypass attempts.

### Phase 5 — Videos
Provider adapter architecture, official YouTube integration and additional providers only after feasibility approval. Exit: provider-specific playback, attribution, age, quota and policy tests pass.

### Phase 6 — Hardening and release
Offline reconciliation, battery/background behaviour, permission loss, force-stop, uninstall/recovery, privacy/security review, Play declarations and real-device QA. Exit: each mode and Android version passes release checklist.

## 14. Definition of done
- Parent pairs a real Android device in either enrollment mode.
- Dashboard identifies active mode and actual capabilities.
- Parent sees installed-app inventory to the extent supported by that mode.
- Rule changes are applied or rejected with a reason; dashboard reports the true result.
- Screen-time measurement and warnings work.
- Browser performs real searches and navigates permitted pages.
- Videos play only through supported integrations and unavailable sources are explained.
- Policies continue locally during temporary internet loss.
- Permissions, privacy, recovery and child explanations are tested.
- No UI reports “blocked”, “locked” or “protected” unless the device confirms it.

## 15. Decisions locked
| Decision | Status |
|---|---|
| Child experience is a native Android app | **Locked** |
| Parent command centre is a web app | **Locked** |
| Support Standard and Fully Managed enrollment | **Locked — C** |
| Installed-app inventory and per-app controls are core | **Locked** |
| Browser must provide real search and navigation | **Locked** |
| Bramble Videos is a curated multi-provider experience | **Locked, subject to provider APIs** |
| Supabase remains backend baseline | **Retained from original plan** |
| Actual enforcement state must be reported, not assumed | **Locked** |

**Implementation rule:** Prove device capabilities before polishing screens that depend on them. Bramble must distinguish a permission, a desired policy and an action the Android device has actually enforced.
