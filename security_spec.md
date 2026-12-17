# Bramble Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every `ParentAccount` document at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. Every `ManagedDevice` document at `/users/{userId}/devices/{deviceId}` cannot exist without a valid parent document at `/users/{userId}`, and `ownerId` must permanently equal `userId` and `request.auth.uid`.
3. `pairingToken`, `pairCode`, `ownerId`, and `createdAt` are immutable once created.
4. `allowedChannels` and `blockedKeywords` arrays are strictly bounded (`<= 50` entries) and validated.
5. No client timestamp spoofing is allowed (`createdAt == request.time`, `updatedAt == request.time`).

## 2. Dirty Dozen Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated read/write**: Reading `/users/alice` or writing `/users/alice/devices/dev1` with `auth == null`.
2. **Cross-user PII peek**: Authenticated user `bob` calling `get` on `/users/alice`.
3. **Blanket collection list**: User `bob` calling `list` on `/users` or `/users/alice/devices`.
4. **Unverified email write**: Authenticated user with `email_verified: false` creating `/users/bob`.
5. **Identity spoofing**: User `bob` creating `/users/bob/devices/dev1` with `ownerId: "alice"`.
6. **Shadow/Ghost field injection**: Creating a device with extra unknown field `isAdmin: true`.
7. **ID poisoning (1.5KB ID)**: Creating `/users/bob/devices/<1500 chars>` or invalid regex chars (`dev$1`).
8. **Invalid mode enum**: Creating a device with `mode: "stealth"` instead of `"kids"` or `"teen"`.
9. **Array overflow / type poisoning**: Creating a device with `allowedChannels` > 50 items or `allowedChannels: [123]`.
10. **Immutable field mutation**: Updating `pairingToken` or `ownerId` on an existing device.
11. **Timestamp spoofing**: Creating or updating a device with client `Date.now()` instead of `request.time`.
12. **Out-of-bounds limit**: Updating `dailyLimitMinutes` to `99999` or `-5`.
