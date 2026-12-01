// Canvas artwork follows the same CSS design tokens as the DOM UI.
export function themePalette(){
 const style=getComputedStyle(document.documentElement);
 const read=(name,fallback)=>style.getPropertyValue(name).trim()||fallback;
 return {background:read('--color-bg','#30241E'),card:read('--color-card','#50382C'),text:read('--color-text','#F2E3C8'),accent:read('--color-accent','#D5A34D'),decor:read('--color-decor','#A45C40'),aux:read('--color-aux','#777D58')};
}
