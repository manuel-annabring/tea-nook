"""Builds the ambient loop (slice 5.0) from two CC0 recordings. Needs ffmpeg; Python stdlib only.

usage: python3 tools/audio/mix_loop.py <water.wav> <room.wav> <out.mp3> [water_gain_db]

The loop period is two repeats of the water recording (its wrap smoothed with a short crossfade). The room tone is cut to the same
period, its overhang crossfaded into its start. The file is padded with PAD seconds of wrapped audio on both sides, so
playing [PAD, PAD + period] loops cleanly whatever delay the MP3 decoder adds.
"""
import math, re, subprocess, sys
from array import array

RATE, CH, PAD, XFADE, WATER_XFADE, TARGET_LUFS = 44100, 2, 0.5, 4.0, 0.1, -30.0
RAW = ['-f', 'f32le', '-ar', str(RATE), '-ac', str(CH)]

def decode(path):
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, *RAW, '-'], check=True, capture_output=True).stdout
    return array('f', out)

def lufs(pcm):
    log = subprocess.run(['ffmpeg', '-hide_banner', *RAW, '-i', '-', '-af', 'ebur128', '-f', 'null', '-'],
                         input=pcm.tobytes(), check=True, capture_output=True).stderr.decode()
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', log)[-1])

water_path, room_path, out_path = sys.argv[1:4]
water_gain = 10 ** (float(sys.argv[4] if len(sys.argv) > 4 else 0) / 20)
water, room = decode(water_path), decode(room_path)
# The water recording jumps at its own wrap (an audible tick), so its tail is crossfaded into its head.
wf = int(WATER_XFADE * RATE) * CH
tail, water = water[-wf:], water[:-wf]
for i in range(wf):
    t = (i // CH) / (wf // CH) * math.pi / 2
    water[i] = tail[i] * math.cos(t) + water[i] * math.sin(t)
period = 2 * len(water)  # interleaved samples
fade = int(XFADE * RATE) * CH
assert len(room) >= period + fade, 'room tone is too short'

bed = room[:period]
for i in range(fade):
    t = (i // CH) / (fade // CH) * math.pi / 2  # equal power: both sides are uncorrelated noise
    bed[i] = room[period + i] * math.cos(t) + room[i] * math.sin(t)

mix = array('f', (b + water_gain * water[i % len(water)] for i, b in enumerate(bed)))
gain = 10 ** ((TARGET_LUFS - lufs(mix)) / 20)
mix = array('f', (s * gain for s in mix))
peak = max(max(mix), -min(mix))
assert peak < 0.9, f'peak too high: {peak:.2f}'

pad = int(PAD * RATE) * CH
padded = mix[-pad:] + mix + mix[:pad]
subprocess.run(['ffmpeg', '-v', 'error', '-y', *RAW, '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', out_path],
               input=padded.tobytes(), check=True)
print(f'{out_path}: loopStart {PAD} loopEnd {PAD + period / CH / RATE:.6f} peak {20 * math.log10(peak):.1f} dBFS')
