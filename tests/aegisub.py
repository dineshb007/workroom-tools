"""Isolated check for TypesettingTools/Aegisub #448. Needs Python 3.10+, Git and C++17."""
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import subprocess

REVISION = 'c88144644c3d9f3aaa2a396f7fe5d5f832c6bf44'
FILES = {
    "libaegisub/include/libaegisub/ass/time.h": "6d7c7725e3117a9557bc4807706c4eb71ef0b8300f7e4f56c44e6fa270d91eaf",
    "libaegisub/include/libaegisub/util.h": "bf8a6727b02f7b5c1f53f8a3655818432d8e81a7a6e63bcc1c663eb7b2ddc1d7",
    "libaegisub/ass/time.cpp": "a8340066215548b0ab88f654738bb274119c5dd45de46c9a888f2f698f6e8821",
    "src/audio_timing_dialogue.cpp": "3eae0ff5e8332de516985db45c7751b266d5932db84f16d69aaa67ae6c9da778",
    "tests/tests/time.cpp": "e5190f8c57835e71fa79c3f435b074d2f4a268f1b173618c7223c4e3e845e9f7",
}
PATCH = Path(__file__).resolve().parents[1]/'docs/aegisub-448.patch.txt'


def prepare(repo, folder):
    # Refuse other revisions. The extracted sections depend on exact line numbers.
    for name, expected in FILES.items():
        data = (repo/name).read_bytes().replace(b'\r\n', b'\n')
        if sha256(data).hexdigest() != expected:
            raise SystemExit(f'Unexpected {name}. Use Aegisub {REVISION} without local changes.')
        target = folder/name
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(data)


def source_sections(folder):
    header, util, timing, dialogue, _ = [(folder/name).read_text().splitlines() for name in FILES]
    return {
        'HEADER': header,
        'MID': util[25:31],
        'TIME': timing[25:91],
        'LINE': dialogue[222:228]+dialogue[235:274],
        'SNAP': dialogue[829:923]
    }


# Keep the actual time class, formatting, loading, applying and snapping functions.
# No editor window, video, keyframes, clipboard or real media are involved.
PROBE = r"""
#include <algorithm>
#include <cassert>
#include <climits>
#include <cstdlib>
#include <iostream>
#include <vector>
#include "time.h"
@MID@
}
@TIME@
}
using agi::Time;
struct AssDialogue { Time Start, End; };
struct AudioMarker {
    int x=0;
    int GetPosition() const { return x; }
    operator int() const { return x; }
    void SetPosition(int n) { x=n; }
    void SwapStyles(AudioMarker&) {}
};
using DialogueTimingMarker=AudioMarker;
using AudioMarkerVector=std::vector<AudioMarker*>;
struct TimeRange {
    int lo,hi;
    TimeRange(int a,int b):lo(a),hi(b){}
    int begin() const {return lo;}
    bool contains(int x) const {return x>=lo && x<hi;}
};
struct TimeableLine {
    AssDialogue* line=nullptr;
    AudioMarker marker1, marker2;
    AudioMarker *left_marker=&marker1, *right_marker=&marker2;
@LINE@
struct EmptyProvider {void GetSnapMarkers(TimeRange, AudioMarkerVector&) const {}};
int tabs(int n) {return std::abs(n);}
namespace boost {
    template<class R, class T> auto find(const R& range,const T& t){
        return std::find(range.begin(),range.end(),t);
    }
    template<class R> auto lower_bound(R& v,int n){
        return std::lower_bound(v.begin(),v.end(),n);
    }
}
struct AudioTimingControllerDialogue {
    std::vector<TimeableLine> inactive_lines, selected_lines;
    TimeableLine active_line;
    int clicked_ms=INT_MIN;
    EmptyProvider keyframes_provider, video_position_provider;
    int SnapMarkers(int,const AudioMarkerVector&) const;
};
@SNAP@
int main(){
    int early=0,late=0,exact=0;
    for (int ms=2600;ms<2700;++ms) {
        for (bool move_start : {true,false}) {
            AssDialogue a{1445,move_start ? ms : ms-37};
            AssDialogue b{move_start ? ms+37 : ms,6370};
            AudioTimingControllerDialogue controller;
            controller.inactive_lines.emplace_back();
            auto &moving=controller.active_line;
            auto &fixed=controller.inactive_lines.front();
            assert(fixed.SetLine(move_start ? &a : &b));
            assert(moving.SetLine(move_start ? &b : &a));
            auto* marker=move_start ? moving.GetLeftMarker() : moving.GetRightMarker();
            controller.SnapMarkers(100,{marker});
            moving.Apply();
            const auto output=move_start ? b.Start : a.End;
            assert(output.GetAssFormatted()==Time(ms).GetAssFormatted());
            if (a.End.GetSrtFormatted()==b.Start.GetSrtFormatted())++exact;
            else if (a.End.GetSrtFormatted()>b.Start.GetSrtFormatted())++early;
            else ++late;
            if(ms==2651 && move_start)
                std::cout << "SRT end " << a.End.GetSrtFormatted() << " / start " << b.Start.GetSrtFormatted() << "\n";
        }
    }
    std::cout << "SRT pairs: " << exact << " touching, " << early << " overlaps, " << late << " gaps\n";
    std::cout << "ASS boundary checks: 200 passed\n";
    assert(exact==@EXACT@ && early==@DIFF@ && late==@DIFF@);
}
"""


def run(folder, candidate):
    if candidate:
        patch = PATCH.read_bytes().replace(b'\r\n',b'\n')
        if sha256(patch).hexdigest()!='e8e372fc055fc88f120a89a5131942178b73bd925bf7d6337f6fb53e45bc2d63':
            raise SystemExit('Use the original patch included with this check.')
        subprocess.run(['git','apply','--no-index','--whitespace=error','-'],cwd=folder,input=patch,check=True)
    parts = source_sections(folder)
    header = '\n'.join(parts['HEADER'])+'\n'
    body = PROBE
    for name in ['MID','TIME','LINE','SNAP']:
        body = body.replace('@'+name+'@','\n'.join(parts[name]))
    (folder/'time.h').write_text(header)
    (folder/'probe.cpp').write_text(body.replace('@EXACT@','200' if candidate else '20')
                                 .replace('@DIFF@','0' if candidate else '90'))
    print('Proposed marker change' if candidate else 'Original marker conversion',flush=True)
    subprocess.run(['c++','-std=c++17','-Wall','-Wextra','probe.cpp','-o','check'],cwd=folder,check=True)
    subprocess.run([folder/'check'],cwd=folder,check=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('aegisub',type=Path,help='Checkout of '+REVISION)
    root=parser.parse_args().aegisub
    with TemporaryDirectory() as directory:
        prepare(root,Path(directory))
        for change in [False,True]:
            run(Path(directory),change)
