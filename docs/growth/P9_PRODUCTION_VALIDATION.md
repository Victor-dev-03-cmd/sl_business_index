# P9 Production validation — preliminary checklist

Do not mark P9 complete until P8 exact-head CI and production SHA are verified.

- Verify live deployment alias, commit, previous READY rollback candidate.
- Read-only public route smoke: home, category, known approved business, About, FAQ, public categories API; check status, canonical URL, no-store/error contract.
- Confirm guest admin/vendor redirect; never attempt real credential guessing or customer mutations.
- Record P8 browser metrics and P5 synthetic benchmark with scope and limitations; compare only like-for-like baselines. No invented before/after improvements.
- Owner device acceptance: Android Chrome, iPhone Safari, desktop Chrome, sign-in/sign-out/account switch, GPS permission grant/deny, Nearby category/radius, Follow/Bell, vendor and admin pages. No claim physical test was performed by emulation.
- Targets: LCP <=2.5s, INP <=200ms, CLS <=0.1, API p95 <300ms where feasible; mark unmeasured metrics explicitly.
- Audit deferred P3 invalidation, P4 index/Neon evidence, P5 Bun runtime cutover, P6 route-specific bundle baseline and P7 per-page deduplication.
- Rollback only with authorization if a regression requires it; never revert database migrations blindly.
- No AI training or provider activation until performance acceptance; no email sending.
