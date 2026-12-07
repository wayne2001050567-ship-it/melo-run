// Canvas artwork follows the same CSS design tokens as the DOM UI.
export function themePalette(){
 const style=getComputedStyle(document.documentElement);
 const read=(name,fallback)=>style.getPropertyValue(name).trim()||fallback;
 return {background:read('--color-bg','#30231B'),card:read('--color-card','#4D3528'),text:read('--color-text','#F3E3C6'),accent:read('--color-accent','#D9A54D'),decor:read('--color-decor','#A45C40'),aux:read('--color-aux','#777D58')};
}
