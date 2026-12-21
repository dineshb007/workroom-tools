// Test one local SRT on a silent black 1280 x 720 Y4M file using LibVLC 3.
#include <vlc/vlc.h>
#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#include <time.h>
#include <unistd.h>

enum { W=1280, H=720 };
static _Alignas(32) unsigned char picture[H][W][4];
static unsigned char gray[H][W];
static pthread_mutex_t guard=PTHREAD_MUTEX_INITIALIZER;
static unsigned frames=0;

static void *lock_pixels(void *opaque,void **planes) {
    (void)opaque;
    pthread_mutex_lock(&guard);
    planes[0]=picture;
    return NULL;
}
static void unlock_pixels(void *opaque,void *id,void *const *planes) {
    (void)opaque;(void)id;(void)planes;
    ++frames;
    pthread_mutex_unlock(&guard);
}
static int snapshot(int cue) {
    pthread_mutex_lock(&guard);
    for(int y=0;y<H;y++)for(int x=0;x<W;x++)gray[y][x]=picture[y][x][1];
    unsigned n=frames;
    pthread_mutex_unlock(&guard);
    if (!n)return -1;
    char name[32];
    snprintf(name,sizeof(name),"vlc%d.pgm",cue);
    FILE *f=fopen(name,"wbx");
    if (!f) return -1;
    fprintf(f,"P5\n%d %d\n255\n",W,H);
    int ok=fwrite(gray,1,sizeof(gray),f)==sizeof(gray);
    return (fclose(f)==0 && ok)?0:-1;
}
int main(int argc,char **argv) {
    if(argc!=3)return 2;
    const char *flags[]={"--ignore-config","--quiet","--no-audio","--no-video-title-show",
        "--no-sub-autodetect-file","--no-osd","--no-metadata-network-access","--no-media-library",
        "--subsdec-encoding=UTF-8","--freetype-font=Arial"};
    libvlc_instance_t *instance=libvlc_new(sizeof(flags)/sizeof(*flags),flags);
    if(!instance) {fprintf(stderr,"No instance\n");return 3;}
    fprintf(stderr,"LibVLC %s\n",libvlc_get_version());
    int status=4;
    libvlc_media_t *m=libvlc_media_new_path(instance,argv[1]);
    if(!m)goto end;
    if(libvlc_media_slaves_add(m,libvlc_media_slave_type_subtitle,4,argv[2]))goto media;
    libvlc_media_player_t *p=libvlc_media_player_new_from_media(m);
    if(!p)goto media;
    libvlc_video_set_callbacks(p,lock_pixels,unlock_pixels,NULL,NULL);
    libvlc_video_set_format(p,"RV32",W,H,W*4);
    if(libvlc_media_player_play(p)!=0)goto finish;
    int i=0;
    for (int j=0;j<600 && i<3;j++) {
        const struct timespec wait={0,40000000};
        nanosleep(&wait,NULL);
        long long ms=libvlc_media_player_get_time(p);
        if(ms>=1500+4000*i) {
            int track=libvlc_video_get_spu(p);
            fprintf(stderr,"Cue %d at %lld ms, track %d\n",i+1,ms,track);
            if(ms>3000+4000*i || track<0 || snapshot(i+1))break;
            ++i;
        }
        libvlc_state_t state=libvlc_media_player_get_state(p);
        if(state==libvlc_Error||state==libvlc_Ended)break;
    }
    if(i==3)status=0;
    libvlc_media_player_stop(p);
finish:
    libvlc_media_player_release(p);
media:
    libvlc_media_release(m);
end:
    libvlc_release(instance);
    return status;
}
