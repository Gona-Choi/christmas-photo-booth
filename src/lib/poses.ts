import { tr } from './i18n'

// One pose per shot, shown on the booth poster while shooting.
export const POSES = [
  { ko: '검지로 볼 콕하기', en: 'Poke your cheeks', subKo: '한쪽, 양쪽 검지로 콕', subEn: 'One finger or both' },
  { ko: '사랑의 총알', en: 'Love shot', subKo: '손가락 총으로 빵야!', subEn: 'Finger gun, bang!' },
  { ko: '고개를 살짝 기울여요', en: 'Tilt your head', subKo: '같이 찍으면 서로 기대기', subEn: 'With friends? Lean in close' },
  { ko: '턱 괴고 카메라 보기', en: 'Chin on your hand', subKo: '한 손도, 두 손도 좋아요', subEn: 'One hand or both' },
  { ko: '손바닥을 카메라 쪽으로 쭉', en: 'Palm out to the camera', subKo: '웃으면서', subEn: 'With a smile' },
  { ko: '크게 웃어요', en: 'Big laugh', subKo: '진짜로 웃기', subEn: 'Really laugh' },
]

export const poseTitle = (i: number) => tr(POSES[i].ko, POSES[i].en)
export const poseSub = (i: number) => tr(POSES[i].subKo, POSES[i].subEn)
