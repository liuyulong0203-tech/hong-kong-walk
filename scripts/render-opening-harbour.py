"""Encode the opening from the original rendered night scene and its separate rain layer."""
from argparse import ArgumentParser
from pathlib import Path
import subprocess

parser = ArgumentParser()
parser.add_argument('camera_render', type=Path)
parser.add_argument('rain_layer', type=Path)
parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1]/'public'/'opening')
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
video = args.output/'harbour-orbit.mp4'
# Use screen blending as in the editable Jianying rain track. Menu music is managed by the game.
filters = ('[0:v]fps=24,scale=960:540:flags=lanczos,setsar=1,format=gbrp[city];'
           '[1:v]fps=24,scale=960:540,setsar=1,format=gbrp[rain];'
           '[city][rain]blend=all_mode=screen:shortest=1,format=yuv420p')
subprocess.run(['ffmpeg','-v','error','-y','-i',str(args.camera_render),'-stream_loop','-1',
                '-i',str(args.rain_layer),'-filter_complex',filters,'-an','-c:v','libx264',
                '-preset','slow','-crf','24','-maxrate','1300k','-bufsize','2M','-movflags','+faststart',str(video)],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',str(video),'-frames:v','1','-q:v','4',str(args.output/'harbour-rain.jpg')],check=True)
