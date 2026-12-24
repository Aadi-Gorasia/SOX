# SOX operations checklist

This checklist must be completed in the actual hosting and database accounts. Repository changes alone do not enable backups, alerts or recovery.

## Before launch

- Record the frontend and backend provider, project, deployed revision, production URLs and authorized administrators in a private operational record. Never add credentials or backup data to Git.
- In the database provider, enable scheduled backups and appropriate retention. Record the schedule, region, access and estimated recovery window. Configure backup-failure alerts.
- Restore a backup into a separate isolated database. Verify representative accounts and game records, access restrictions and application connectivity. Record the restore time; never test by replacing production data.
- Configure external uptime checks for the frontend and backend `/ready`, plus notifications to a monitored contact. Alert on sustained failures, elevated errors, database capacity and backup failures; test alert delivery.
- Record deployment and rollback steps for both services. Confirm that the selected rollback version is compatible with the database and durable protocol; never mix incompatible versions. Follow [deployment guidance](DEPLOYMENT.md).
- Agree on who receives and responds to incidents and where public status updates go. Set an initial response procedure and escalation contact.

## After an alert

1. Confirm the incident and impact using service status, logs and `/ready`; avoid publishing personal data or credentials.
2. Pause promotional activity if new players cannot use core features. Inform affected players through the established status channel.
3. Preserve logs and backups before any migration or recovery. Use the documented rollback or isolate and restore to a separate environment as appropriate.
4. Verify registration, game creation, moves and completed-game records after recovery. Record the cause and corrective action.

## Evidence

Record provider, timestamp, owner, check result and a private link to evidence for every backup, restore, alert and rollback exercise. Do not mark these items complete until the actual production setup has been checked.
