// 미니룸에서 사용하는 모든 에셋 데이터를 관리하는 파일입니다.
// 새로운 아이콘이나 캐릭터를 추가하고 싶을 때 이 파일만 수정하면 됩니다.

export const WALLPAPERS = [
  { id: 'w1', name: '벽지 1', isFree: true, price: 0, left: '#fcfaf2', right: '#f5f3e9', baseLeft: '#e8e5d1', baseRight: '#dfdbb9', pattern: 'stripe', stripeColor: '#f0ebd6' },
  { id: 'w2', name: '벽지 2', isFree: true, price: 0, left: '#e1eff5', right: '#d6e9f0', baseLeft: '#b8d6e3', baseRight: '#abcde0', pattern: 'stripe', stripeColor: '#cde4ec' },
  { id: 'w3', name: '벽지 3', isFree: false, price: 2, left: '#fcfce6', right: '#f5f5db', baseLeft: '#e8e8c8', baseRight: '#dfdfb9', pattern: 'none' },
  { id: 'w4', name: '벽지 4', isFree: false, price: 2, left: '#d4d6cd', right: '#cbcec5', baseLeft: '#b8bbb2', baseRight: '#afb2a8', pattern: 'none' },
  { id: 'w5', name: '벽지 5', isFree: false, price: 3, left: '#e8e8e8', right: '#e0e0e0', baseLeft: '#c8c8c8', baseRight: '#bdbdbd', pattern: 'stripe', stripeColor: '#bbbbbb' },
  { id: 'w6', name: '벽지 6', isFree: false, price: 3, left: '#c2ded6', right: '#b5d6cc', baseLeft: '#98c4b6', baseRight: '#8cbaab', pattern: 'stripe', stripeColor: '#96c4b6' },
  { id: 'w_default', name: '기본 벽', isFree: true, price: 0, left: '#d2dfe8', right: '#cedbe3', baseLeft: '#a6becb', baseRight: '#abc3d0', pattern: 'none' }
];

export const FLOORS = [
  { id: 'f_default', name: '기본 바닥', isFree: true, price: 0, color: '#7b97a8', pattern: 'none' },
  { id: 'f1', name: '바닥 1', isFree: true, price: 0, color: '#e5d7af', pattern: 'wood' },
  { id: 'f2', name: '바닥 2', isFree: true, price: 0, color: '#d1cdc9', pattern: 'wood' },
  { id: 'f3', name: '바닥 3', isFree: false, price: 3, color: '#bce1fa', pattern: 'diamond', diamondColor: '#ffffff' },
  { id: 'f4', name: '바닥 4', isFree: false, price: 3, color: '#e6e6e6', pattern: 'diamond', diamondColor: '#ffffff' },
  { id: 'f5', name: '바닥 5', isFree: false, price: 4, color: '#c49e70', pattern: 'dots' },
  { id: 'f6', name: '바닥 6', isFree: false, price: 3, color: '#eceee3', pattern: 'diamond_outline', diamondColor: '#d6cbbd' },
  { id: 'f7', name: '바닥 7', isFree: false, price: 3, color: '#e0dfcd', pattern: 'diamond_outline', diamondColor: '#c5b49d' },
  { id: 'f8', name: '바닥 8', isFree: false, price: 3, color: '#cba799', pattern: 'wood' },
  { id: 'f9', name: '바닥 9', isFree: false, price: 4, color: '#a66e4a', pattern: 'dots' },
  { id: 'f10', name: '바닥 10', isFree: false, price: 5, color: '#7d8fa3', pattern: 'diamond_outline', diamondColor: '#586b85', icon: 'music' },
  { id: 'f11', name: '바닥 11', isFree: false, price: 6, color: '#888888', pattern: 'dots' },
  { id: 'f12', name: '바닥 12', isFree: false, price: 6, color: '#aa6030', pattern: 'dots' },
  { id: 'f13', name: '바닥 13', isFree: false, price: 6, color: '#c8a47a', pattern: 'dots' },
  { id: 'f14', name: '바닥 14', isFree: false, price: 6, color: '#5ebdff', pattern: 'diamond', diamondColor: '#209ced' },
  { id: 'f15', name: '바닥 15', isFree: false, price: 5, color: '#efebe3', pattern: 'dots' },
  { id: 'f16', name: '바닥 16', isFree: false, price: 5, color: '#dcf1fe', pattern: 'dots' },
  { id: 'f17', name: '바닥 17', isFree: false, price: 5, color: '#fadbf4', pattern: 'dots' },
];

export const FURNITURE_ITEMS = [
  // --- 캐릭터 ---
  { id: 'character_man', name: '숲지기(남)', type: 'character', isSprite: false, isMultiDir: true, price: 0, width: 65, height: 110, icon: '/3.png', thumbnail: '/1.png', emoji: false },
  { id: 'character_woman', name: '숲지기(여)', type: 'character', isSprite: false, isMultiDir: true, price: 0, width: 65, height: 110, icon: '/4.png', thumbnail: '/2.png', emoji: false },
  { id: 'character_sprite', name: '모션캐릭터', type: 'character', isSprite: true, price: 0, width: 150, height: 150, icon: '/character-sprite.png', emoji: false },
  { id: 'character_lee', name: 'LEE', type: 'character', isSprite: true, price: 0, width: 150, height: 150, icon: '/LEE.png', emoji: false,
    frames: [
      { sx: 0, sy: 5, sw: 155, sh: 232 },
      { sx: 160, sy: 5, sw: 145, sh: 232 },
      { sx: 310, sy: 5, sw: 145, sh: 232 },
      { sx: 460, sy: 5, sw: 150, sh: 232 },
      { sx: 615, sy: 5, sw: 145, sh: 232 },
      { sx: 765, sy: 5, sw: 145, sh: 233 },
      { sx: 915, sy: 5, sw: 145, sh: 232 },
    ]
  },
  { id: 'character_shin', name: 'shin', type: 'character', isSprite: true, price: 0, width: 150, height: 150, icon: '/shin.png', emoji: false, 
    idleSequence: [6],
    noBreathing: true,
    frames: [
      { sx: 0, sy: 5, sw: 155, sh: 232 },
      { sx: 160, sy: 5, sw: 145, sh: 232 },
      { sx: 310, sy: 5, sw: 145, sh: 232 },
      { sx: 460, sy: 5, sw: 150, sh: 232 },
      { sx: 615, sy: 5, sw: 145, sh: 232 },
      { sx: 765, sy: 5, sw: 145, sh: 233 },
      { sx: 915, sy: 5, sw: 145, sh: 232 },
    ]
  },
  { id: 'character_shin2', name: 'shin 2', type: 'character', isSprite: true, price: 0, width: 150, height: 150, icon: '/shin2.png', emoji: false, 
    idleSequence: [6],
    noBreathing: true,
    frames: [
      { sx: 0, sy: 5, sw: 155, sh: 232 },
      { sx: 160, sy: 5, sw: 145, sh: 232 },
      { sx: 310, sy: 5, sw: 145, sh: 232 },
      { sx: 460, sy: 5, sw: 150, sh: 232 },
      { sx: 615, sy: 5, sw: 145, sh: 232 },
      { sx: 765, sy: 5, sw: 145, sh: 233 },
      { sx: 915, sy: 5, sw: 145, sh: 232 },
    ]
  },
  
  // --- 가구 ---
  { id: 'custom_fridge', name: '냉장고', type: 'furniture', price: 0, width: 50, height: 90, icon: '/fridge.png', emoji: false },
  { id: 'custom_keyboard', name: '키보드', type: 'furniture', price: 0, width: 90, height: 50, icon: '/keyboard.png', emoji: false },
  { id: 'custom_bed', name: '보라색 침대', type: 'furniture', price: 0, width: 120, height: 80, icon: '/bed.png', emoji: false },
  { id: 'custom_computer', name: '컴퓨터 책상', type: 'furniture', price: 0, width: 90, height: 90, icon: '/computer.png', emoji: false },
  { id: 'box_tv', name: '네모 TV', type: 'furniture', price: 10, width: 60, height: 40, icon: '📺', emoji: true },
  { id: 'sofa_red', name: '레드 소파', type: 'furniture', price: 15, width: 80, height: 50, icon: '🛋️', emoji: true },
  { id: 'bed_blue', name: '블루 침대', type: 'furniture', price: 20, width: 100, height: 60, icon: '🛏️', emoji: true },

  // --- 소품 ---
  { id: 'custom_lamp', name: '램프', type: 'prop', price: 0, width: 40, height: 40, icon: '/lamp.png', emoji: false },
  { id: 'cactus', name: '선인장', type: 'prop', price: 5, width: 30, height: 50, icon: '🌵', emoji: true },
  { id: 'radio', name: '라디오', type: 'prop', price: 8, width: 40, height: 30, icon: '📻', emoji: true },
  { id: 'book', name: '쌓인 책', type: 'prop', price: 3, width: 30, height: 30, icon: '📚', emoji: true },
  { id: 'plant', name: '관엽식물', type: 'prop', price: 6, width: 40, height: 70, icon: '🪴', emoji: true },
  { id: 'duck', name: '오리 인형', type: 'prop', price: 3, width: 30, height: 30, icon: '🦆', emoji: true },
];

export type Frame = { sx: number; sy: number; sw: number; sh: number; };

export const FRAMES: Frame[] = [
  { sx: 17, sy: 5, sw: 118, sh: 232 }, // 1번
  { sx: 189, sy: 5, sw: 97, sh: 232 }, // 2번
  { sx: 312, sy: 5, sw: 107, sh: 232 }, // 3번
  { sx: 468, sy: 5, sw: 100, sh: 232 }, // 4번
  { sx: 628, sy: 5, sw: 86, sh: 232 }, // 5번
  { sx: 776, sy: 5, sw: 89, sh: 233 }, // 6번
  { sx: 928, sy: 5, sw: 86, sh: 232 }, // 7번
];

export const IDLE_SEQUENCE = [4, 5, 4];   // 5번 -> 6번 -> 5번
export const GREET_SEQUENCE = [2, 3, 2];  // 3번 -> 4번 -> 3번
export const HEART_SEQUENCE = [0, 1, 0];  // 1번 -> 2번 -> 1번

export const ACTION_FRAME_DURATION = 180;
export const IDLE_FRAME_DURATION = 900;
