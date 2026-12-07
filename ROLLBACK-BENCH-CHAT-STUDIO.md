# Rollback — bench chat / Studio pilot

Baseline: 4fb9f1a5d7eb6a900ba2c9c6851b4d7761350532.
Preserved source: /root/projects/worktrees/pulso-prumo-glass-chat-release-20261207.
Current source is isolated. No data migrations, deletion, external sends or credentials changes.
Private candidate only. Before promotion verify current manifest still identifies baseline; preserve current launcher and environment references.
Revert by stopping only the new candidate unit and launching preserved baseline through the same launch-candidate.py, ports3115/33115, private origin44989. Do not change Tailscale Serve, Firebase identity or local data. Previous receipts remain artifacts/pulso-prumo-glass-chat-20261207/.
