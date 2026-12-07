"""Launch the paired official runtime using the existing protected environment.

No credential is exported to the frontend or copied into the release artifact.
State remains at its existing canonical location; bindings are the validated
read-only finance integration already used by the candidate.
"""
import json
import os
from pathlib import Path

env = json.loads(Path('/root/.openclaw/private/pulso-official-runtime/env.json').read_text())
env.setdefault('PULSO_FINANCE_ENGINES_CONFIG', '/root/pulso-labs/lastro-finance-20261201/candidate-read-bindings.json')
os.execve('/usr/bin/node', ['node', 'scripts/production-workbench-server.cjs'], env)
