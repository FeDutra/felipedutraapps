#!/usr/bin/env python3
"""Bounded CPU analysis for ECO/RITMO. Read-only original. Run with studio-cpu-v1 Python."""
import os
for key in ['OPENBLAS_NUM_THREADS','OMP_NUM_THREADS','NUMBA_NUM_THREADS']:os.environ[key]='1'
import argparse,json,pathlib,subprocess
p=argparse.ArgumentParser();p.add_argument('audio');a=p.parse_args();source=pathlib.Path(a.audio).resolve()
if not source.is_file() or source.stat().st_size>64*1024*1024:raise SystemExit('arquivo ausente ou maior que 64 MiB')
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-of','json',str(source)],timeout=15))
duration=float(probe['format']['duration'])
if not 0<duration<=60:raise SystemExit('canária limitada a 60 segundos; preservar original e preparar trecho')
import librosa,numpy as np
y,sr=librosa.load(str(source),sr=22050,mono=True,duration=60)
print(json.dumps({'schema':'pulso.audio.analysis.v1','tool':'librosa','version':librosa.__version__,'sourceName':source.name,'durationSeconds':duration,'analysisSampleRate':sr,'rms':float(np.mean(librosa.feature.rms(y=y))),'spectralCentroidHz':float(np.mean(librosa.feature.spectral_centroid(y=y,sr=sr))),'gpu':False,'originalModified':False}))
