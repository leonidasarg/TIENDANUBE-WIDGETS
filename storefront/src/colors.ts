import { theme } from "@tiendanube/nube-sdk-ui";

// Themes name their colors differently. Those of the new editor (Ipanema)
// define `--button-primary-*` with whole colors. Patagonia defines
// `--button-*` with only the channels, like `29,29,29`.

/** The background of the store's main button. */
export const PRIMARY =
	"var(--button-primary-background, rgb(var(--button-background, 29,29,29)))";
/** The text of the store's main button. */
export const ON_PRIMARY =
	"var(--button-primary-color, rgb(var(--button-foreground, 255,255,255)))";
/** The text of the page, which every slot inherits. */
export const TEXT = "currentColor";

/**
 * Paints with the background of the page. Both kinds of theme use the same
 * name for it, so only one of the two lines is valid and the other is ignored.
 */
export const pageBackground = `
	background-color: ${theme.color.main.background};
	background-image: linear-gradient(rgb(${theme.color.main.background}) 0 0);
`;
