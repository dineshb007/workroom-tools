// Render a small, single-frame white-on-black test. For the supplied fixtures only.
#include <ass/ass.h>
#include <stdio.h>
#include <stdint.h>
#include <stdarg.h>
#include <string.h>

enum { W=1280, H=720, MAX_SCRIPT=65536 };
static unsigned char pixels[H][W];
static char script[MAX_SCRIPT+1];
static void log_message(int level, const char *fmt, va_list args, void *data) {
    (void)data;
    if (level <= 3) { vfprintf(stderr, fmt, args); fputc('\n',stderr); }
}
int main(int argc, char **argv) {
    if (argc != 2 || strlen(argv[1])!=1 || argv[1][0]<'1' || argv[1][0]>'3') {
        fprintf(stderr,"Choose cue 1, 2, or 3.\n");
        return 2;
    }
    int time_ms = 1000 + (argv[1][0]-'1') * 4000;
    fprintf(stderr, "libass 0x%08x\n", (unsigned)ass_library_version());
    size_t size = fread(script, 1, sizeof script, stdin);
    if (!size || size > MAX_SCRIPT || ferror(stdin)) return 2;
    ASS_Library *lib = ass_library_init();
    if (!lib) return 3;
    ass_set_message_cb(lib, log_message, NULL);
    ASS_Renderer *r = ass_renderer_init(lib);
    if (!r) { ass_library_done(lib); return 4; }
    ass_set_frame_size(r,W,H);
    ass_set_storage_size(r,W,H);
    ass_set_fonts(r,NULL,"Arial",ASS_FONTPROVIDER_AUTODETECT,NULL,1);
    ASS_Track *track = ass_read_memory(lib,script,size,NULL);
    int rc=5;
    if (track) {
        ASS_Image *image=ass_render_frame(r,track,time_ms,NULL);
        if (image) {
            for (const ASS_Image *im=image;im;im=im->next) {
                for (int j=0; j<im->h; j++) for (int i=0; i<im->w; i++) {
                    int x=im->dst_x+i, y=im->dst_y+j;
                    if (x<0 || x>=W || y<0 || y>=H) continue;
                    unsigned a = (im->bitmap[(size_t)j*im->stride+i]*(255u-(im->color&255u))+127u)/255u;
                    pixels[y][x] = ((im->color>>24)*a + pixels[y][x]*(255u-a)+127u)/255u;
                }
            }
            printf("P5\n%d %d\n255\n",W,H);
            rc = (fwrite(pixels,1,sizeof pixels,stdout)==sizeof pixels && !fflush(stdout)) ? 0 : 6;
        }
        ass_free_track(track);
    }
    ass_renderer_done(r);
    ass_library_done(lib);
    return rc;
}
