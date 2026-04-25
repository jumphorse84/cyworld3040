import React, { useState, useEffect, memo } from 'react';
import { Play, Square, ListMusic, Disc } from 'lucide-react';
import ReactPlayer from 'react-player';

// Use original cyworld vibe default
const DEFAULT_BGM = { title: 'Y (Please Tell Me Why)', artist: '프리스타일', youtubeId: 'FwDOfG4z_wM' };

const Player = ReactPlayer as any;

const BgmWidget = memo(function BgmWidget({ jukeboxEntries = [], inline = false }: { jukeboxEntries: any[], inline?: boolean }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [mainBgm, setMainBgm] = useState(DEFAULT_BGM);

  // Sync mainBgm with DB
  useEffect(() => {
    let bgm = jukeboxEntries.find((s: any) => s.isMain) || jukeboxEntries[0];
    if (!bgm || !bgm.youtubeId) {
      bgm = DEFAULT_BGM;
    }
    
    if (bgm.youtubeId !== mainBgm.youtubeId) {
      setMainBgm(bgm);
      setIsPlaying(false);
    }
  }, [jukeboxEntries, mainBgm.youtubeId]);

  if (inline) {
    return (
      <div className="flex items-center px-2 py-1.5 bg-[#eaf4f9] border-t border-gray-300 font-['Dotum'] w-full box-border">
        <Disc size={12} className={`text-gray-600 shrink-0 ${isPlaying ? 'animate-spin' : ''}`} />
        <div className="flex-1 text-[11px] text-gray-700 truncate px-1" title={`${mainBgm.artist} - ${mainBgm.title}`}>
          {mainBgm.artist} - <span className={isPlaying ? 'text-[#ff6600]' : ''}>{mainBgm.title}</span>
        </div>
        <div className="flex gap-[1px] shrink-0">
          <button 
            className="border border-[#bbb] bg-white p-[1px] hover:bg-gray-100 active:bg-gray-200"
            onClick={() => setIsPlaying(true)}
          >
            <Play size={8} fill={isPlaying ? "#ff6600" : "#666"} color={isPlaying ? "#ff6600" : "#666"} />
          </button>
          <button 
            className="border border-[#bbb] bg-white p-[1px] hover:bg-gray-100 active:bg-gray-200"
            onClick={() => setIsPlaying(false)}
          >
            <Square size={8} fill={!isPlaying ? "#ff6600" : "#666"} color={!isPlaying ? "#ff6600" : "#666"} />
          </button>
          <button className="border border-[#bbb] bg-white text-[9px] px-1 text-gray-600 hover:bg-gray-100 active:bg-gray-200 font-bold tracking-tighter">
            LIST
          </button>
        </div>
        
        {/* Hidden player */}
        <div className="absolute overflow-hidden" style={{ width: '1px', height: '1px', left: '-9999px', top: '0', pointerEvents: 'none' }}>
          <Player 
            url={`https://www.youtube.com/watch?v=${mainBgm.youtubeId}`} 
            playing={isPlaying} 
            onEnded={() => setIsPlaying(false)}
            width="100%" 
            height="100%"
            volume={0.5}
            config={{
              youtube: {
                origin: typeof window !== 'undefined' ? window.location.origin : ''
              }
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-400 p-2.5 shadow-[2px_2px_0_rgba(0,0,0,0.1)] mt-1 pointer-events-auto relative">
      <div className="flex items-center gap-1 text-[10px] font-bold text-gray-700 mb-1">
        <Play size={10} className="text-[#3eb3c7]"/> BGM Player
      </div>
      <div className="text-[10px] text-gray-600 truncate mt-1">
        <span className={isPlaying ? 'animate-pulse text-[#2d8db7] font-bold' : ''}>
          {mainBgm.title} - {mainBgm.artist}
        </span>
      </div>
      <div className="flex gap-1 mt-2">
        <button 
          className={`border p-[2px] cursor-pointer transition-colors ${!isPlaying ? 'text-gray-400 border-gray-200' : 'text-red-500 border-red-500 bg-red-50'}`}
          onClick={() => setIsPlaying(false)}
        >
          <Square size={12} />
        </button> 
        <button
          className={`border p-[2px] cursor-pointer transition-colors ${isPlaying ? 'text-gray-400 border-gray-200' : 'text-blue-500 border-blue-500 bg-blue-50'}`}
          onClick={() => setIsPlaying(true)}
        >
          <Play size={12} />
        </button>
      </div>
      
      {/* 
        A visually hidden player.
        We rely on the newly added "autoplay" framePermission in metadata.json
        to allow our custom play button to properly trigger cross-origin iframe media.
      */}
      <div className="absolute overflow-hidden" style={{ width: '1px', height: '1px', left: '-9999px', top: '0', pointerEvents: 'none' }}>
        <Player 
          url={`https://www.youtube.com/watch?v=${mainBgm.youtubeId}`} 
          playing={isPlaying} 
          onEnded={() => setIsPlaying(false)}
          width="100%" 
          height="100%"
          volume={0.5}
          config={{
            youtube: {
              origin: typeof window !== 'undefined' ? window.location.origin : ''
            }
          }}
        />
      </div>
    </div>
  );
});

export default BgmWidget;
