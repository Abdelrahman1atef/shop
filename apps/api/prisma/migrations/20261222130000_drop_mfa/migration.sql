-- MFA is out of the plan (22 December): an admin signs in with an email and a password, the same
-- shape as the customer. The sub-roles, the permission codes and the audit rows stay, because
-- those are what make an admin action traceable; only the second factor goes.
--
-- The two tables were created in the init migration, so they are dropped here rather than edited
-- out of history: every database that already ran init keeps one history, and no environment is
-- left holding tables the schema no longer knows about.
DROP TABLE `RecoveryCode`;
DROP TABLE `MfaCredential`;
