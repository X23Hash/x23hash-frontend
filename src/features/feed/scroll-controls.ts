export type ScrollState = {
  y: number;
  anchor: number;
  direction: number;
  hidden: boolean;
};
export const initialScroll: ScrollState = {
  y: 0,
  anchor: 0,
  direction: 0,
  hidden: false,
};
export function updateScroll(
  previous: ScrollState,
  offset: number,
): ScrollState {
  const y = Math.max(0, offset);
  if (y === 0) return initialScroll;
  const direction = Math.sign(y - previous.y);
  if (!direction) return previous;
  const anchor =
    direction === previous.direction ? previous.anchor : previous.y;
  const distance = Math.abs(y - anchor);
  return {
    y,
    anchor,
    direction,
    hidden:
      direction > 0 && distance > 80
        ? true
        : direction < 0 && distance >= 8
          ? false
          : previous.hidden,
  };
}

// 오래 넘기면 지나간 글이 계속 쌓이므로, 보고 있는 글이 trimAt번째를 넘으면 앞쪽을 덜어 내고
// 뒤로 keepBehind개만 남깁니다(그만큼은 되돌아가 볼 수 있음). 돌려주는 값은 덜어 낼 개수입니다.
export const keepBehind = 50;
export const trimAt = 100;
export const headToDrop = (index: number) =>
  index >= trimAt ? index - keepBehind : 0;
