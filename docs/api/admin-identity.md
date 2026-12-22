# Admin identity

Decided 22 December, at the owner's request: **no second factor.** An admin signs in with an
email and a password, the same shape as the customer. No TOTP, no recovery codes, and no
dev-only bypass flag to maintain.

MFA can come back later as an optional setting on the admin account. It is written down here so
that its absence reads as a decision rather than an oversight.

What did not change with it:

- the sub-roles (`OWNER`, `OPS`, `SUPPORT`, `FINANCE`) and the permission codes they map to;
- the audit row written on every privileged write;
- the session's idle and absolute expiry, and the attempt limit on sign-in.

Those are what make an admin action traceable. Only the second factor goes.

The two tables the init migration created for it (`MfaCredential`, `RecoveryCode`) are dropped
in `20261222130000_drop_mfa`. The migration history is append-only, so they are dropped rather
than edited out of the init migration, and no database is left holding tables the schema no
longer knows about.
