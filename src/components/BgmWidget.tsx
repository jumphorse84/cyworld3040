import React, { useState, useEffect, useRef, memo } from 'react';
import './BgmWidget.css';

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

interface Track {
  title: string;
  id: string;
}

const BgmWidget = memo(function BgmWidget({ jukeboxEntries = [], inline = false }: { jukeboxEntries?: any[], inline?: boolean }) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [showAddPanel, setShowAddPanel] = useState(false);

  const [newUrl, setNewUrl] = useState('');
  const [newTitle, setNewTitle] = useState('');
  
  const playerRef = useRef<any>(null);
  const containerId = useRef(`youtube-player-${Math.random().toString(36).substr(2, 9)}`);

  // Sync props -> tracks (if using Firebase jukeboxEntries)
  useEffect(() => {
    if (jukeboxEntries && jukeboxEntries.length > 0) {
      const bgmEntries = jukeboxEntries.filter((entry: any) => entry.isBgm);
      
      if (bgmEntries.length > 0) {
        const formattedTracks = bgmEntries.map((entry: any) => ({
          title: `${entry.artist} - ${entry.title}`,
          id: entry.youtubeId
        }));
        setTracks(formattedTracks);
        
        const mainIndex = bgmEntries.findIndex((e: any) => e.isMain);
        if (mainIndex !== -1 && currentTrackIndex !== mainIndex) {
          setCurrentTrackIndex(mainIndex);
        } else if (currentTrackIndex >= formattedTracks.length) {
          setCurrentTrackIndex(0);
        }
      } else {
        setTracks([]);
      }
    } else {
      // Load from localStorage as fallback
      const localTracks = JSON.parse(localStorage.getItem('bgm-tracks') || '[]');
      if (localTracks.length === 0) {
        setTracks([
          { title: "프리스타일 - Y", id: "kYJ5oV40d4k" },
          { title: "에픽하이 - Love Love Love", id: "kYJm3W-c9j0" }
        ]);
      } else {
        setTracks(localTracks);
      }
    }
  }, [jukeboxEntries]);

  // Load YouTube API
  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName('script')[0];
      if (firstScriptTag && firstScriptTag.parentNode) {
        firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
      } else {
        document.head.appendChild(tag);
      }
    }

    window.onYouTubeIframeAPIReady = () => {
      initPlayer();
    };

    return () => {
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, []);

  const nextTrackRef = useRef<() => void>(() => {});

  useEffect(() => {
    nextTrackRef.current = nextTrack;
  }, [tracks, currentTrackIndex, isPlayerReady]);

  useEffect(() => {
    if (window.YT && window.YT.Player && !playerRef.current && tracks.length > 0) {
      initPlayer();
    }
  }, [tracks]);

  const initPlayer = () => {
    if (!window.YT || !window.YT.Player) return;
    if (playerRef.current) playerRef.current.destroy();

    const initialVideoId = tracks.length > 0 ? tracks[currentTrackIndex]?.id : '';

    playerRef.current = new window.YT.Player(containerId.current, {
      height: '120', 
      width: '200', 
      videoId: initialVideoId,
      playerVars: { 
        'autoplay': 0, 
        'controls': 1, 
        'origin': window.location.origin 
      },
      events: {
        'onReady': () => { setIsPlayerReady(true); },
        'onStateChange': (event: any) => {
          if (event.data === window.YT.PlayerState.ENDED) {
            nextTrackRef.current();
          }
          if (event.data === window.YT.PlayerState.PLAYING) setIsPlaying(true);
          if (event.data === window.YT.PlayerState.PAUSED) setIsPlaying(false);
        }
      }
    });
  };

  const playTrack = (index: number) => {
    if (!playerRef.current || !isPlayerReady || tracks.length === 0) return;
    setCurrentTrackIndex(index);
    playerRef.current.loadVideoById(tracks[index].id);
    playerRef.current.unMute();
    playerRef.current.playVideo();
    setIsPlaying(true);
  };

  const nextTrack = () => {
    if (tracks.length === 0) return;
    const nextIndex = (currentTrackIndex + 1) % tracks.length;
    playTrack(nextIndex);
  };

  const prevTrack = () => {
    if (tracks.length === 0) return;
    const prevIndex = (currentTrackIndex - 1 + tracks.length) % tracks.length;
    playTrack(prevIndex);
  };

  const handlePlay = () => {
    if (!playerRef.current || !isPlayerReady || tracks.length === 0) return;
    if (isPlaying) return;
    
    // If not playing, play it
    if (playerRef.current.getPlayerState() !== window.YT.PlayerState.PLAYING) {
      const currentVideoId = playerRef.current.getVideoData()?.video_id;
      if (!currentVideoId || currentVideoId !== tracks[currentTrackIndex].id) {
         playerRef.current.loadVideoById(tracks[currentTrackIndex].id);
      }
      playerRef.current.unMute();
      playerRef.current.playVideo();
    }
  };

  const handleStop = () => {
    if (!playerRef.current || !isPlayerReady) return;
    playerRef.current.pauseVideo();
    setIsPlaying(false);
  };

  const handleAddTrack = () => {
    let videoId = newUrl.trim();
    if (videoId.includes('v=')) {
      videoId = videoId.split('v=')[1].split('&')[0];
    } else if (videoId.includes('youtu.be/')) {
      videoId = videoId.split('youtu.be/')[1].split('?')[0];
    }

    if (!videoId || !newTitle.trim()) {
      alert('유효한 링크와 제목을 입력하세요.');
      return;
    }

    const newTracks = [...tracks, { title: newTitle, id: videoId }];
    setTracks(newTracks);
    localStorage.setItem('bgm-tracks', JSON.stringify(newTracks));
    
    setNewUrl('');
    setNewTitle('');
    setShowAddPanel(false);
    setShowPlaylist(true);
  };

  const handleDeleteTrack = (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    const newTracks = tracks.filter((_, i) => i !== index);
    setTracks(newTracks);
    localStorage.setItem('bgm-tracks', JSON.stringify(newTracks));
  };

  const [volume, setVolume] = useState(100);

  // Update volume
  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setVolume(val);
    if (playerRef.current && isPlayerReady) {
      playerRef.current.setVolume(val);
    }
  };

  return (
    <div id="bgm-player-container" style={{ width: inline ? '100%' : '200px' }}>
      <div className="retro-player">
        {/* Top Row: Track Info */}
        <div className={`track-row ${isPlaying ? 'playing-bg' : ''}`}>
          <div className="cd-icon"></div>
          <div className="track-info" style={{ minWidth: 0 }}>
            {isPlaying ? (
              <div style={{ width: '100%', height: '100%', overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
                <span style={{ fontSize: '10px', color: '#333', lineHeight: '18px', whiteSpace: 'nowrap', display: 'inline-block', animation: 'marquee-scroll 8s linear infinite' }}>
                  {tracks.length > 0 ? tracks[currentTrackIndex]?.title : '준비 중...'}
                </span>
              </div>
            ) : (
              <div style={{ width: '100%', overflow: 'hidden' }}>
                <span style={{ 
                  fontSize: '10px', 
                  color: '#333', 
                  lineHeight: '18px', 
                  paddingLeft: '5px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: 'block'
                }}>
                  {tracks.length > 0 ? tracks[currentTrackIndex]?.title : '준비 중...'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Row: Controls */}
        <div className="controls-row">
          <div className="playback-controls">
            {isPlaying ? (
              <button className="btn-icon" title="Pause" onClick={handleStop}>
                <div className="icon-pause"></div>
              </button>
            ) : (
              <button className="btn-icon" title="Play" onClick={handlePlay}>
                <div className="icon-play"></div>
              </button>
            )}
            <button className="btn-icon" title="Stop" onClick={handleStop}>
              <div className="icon-stop"></div>
            </button>
            <button className="btn-icon" title="Prev" onClick={prevTrack}>
              <div className="icon-prev"></div>
            </button>
            <button className="btn-icon" title="Next" onClick={nextTrack}>
              <div className="icon-next"></div>
            </button>
          </div>
          
          <div className="volume-controls">
            <span className="icon-vol">🔊</span>
            <input 
              type="range" 
              min="0" 
              max="100" 
              value={volume} 
              onChange={handleVolumeChange}
              className="vol-slider"
              title="Volume"
            />
          </div>
          
          <div className="menu-controls">
            <button className={`btn-list ${showPlaylist ? 'active' : ''}`} onClick={() => { setShowPlaylist(!showPlaylist); setShowAddPanel(false); }}>LIST</button>
            <button className="btn-add" title="Add song" onClick={() => { setShowAddPanel(!showAddPanel); setShowPlaylist(false); }}>+</button>
          </div>
        </div>
      </div>

      {/* Youtube Player (Hidden) */}
      <div id={containerId.current} style={{ position: 'fixed', bottom: '-130px', right: '10px', width: '220px', height: '130px', opacity: 0, pointerEvents: 'none', zIndex: -1 }}></div>

      {/* Playlist Menu */}
      {showPlaylist && (
        <div id="playlist-container">
          <ul id="playlist">
            {tracks.map((track, idx) => (
              <li 
                key={idx} 
                className={idx === currentTrackIndex ? 'active' : ''}
                onClick={() => playTrack(idx)}
              >
                <span style={{ fontSize: '10px' }}>{track.title}</span>
                <button className="del-btn" onClick={(e) => handleDeleteTrack(e, idx)}>X</button>
              </li>
            ))}
            {tracks.length === 0 && <li style={{ fontSize: '10px', color: '#999' }}>등록된 곡이 없습니다.</li>}
          </ul>
        </div>
      )}

      {/* Add Song Panel */}
      {showAddPanel && (
        <div id="add-song-panel">
          <p className="add-song-title">🎵 유튜브 링크 추가</p>
          <p className="add-song-hint">영상 URL 또는 ID를 아래에 붙여넣으세요.</p>
          <input 
            id="youtube-url-input" 
            type="text" 
            placeholder="예: https://youtu.be/VIDEO_ID" 
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
          />
          <input 
            id="song-title-input" 
            type="text" 
            placeholder="곡 제목 (예: 프리스타일 - Y)" 
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <div className="add-song-actions">
            <button className="action-btn primary" onClick={handleAddTrack}>플레이리스트에 추가</button>
            <button className="action-btn" onClick={() => setShowAddPanel(false)}>취소</button>
          </div>
        </div>
      )}
    </div>
  );
});

export default BgmWidget;
