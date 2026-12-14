// Registers the "calltrigger" icon set with the Home Assistant frontend, so
// "calltrigger:logo" can be used wherever an icon is accepted (the panel's
// sidebar entry in particular). Loaded at frontend startup as an extra module.
//
// The logo is the app icon (the "C" with the arrow) redrawn in the Material
// Design Icons style: one path on a 24x24 grid, without colors of its own, so
// Home Assistant tints it like any other icon.

interface CustomIcon {
  path: string;
}

interface CustomIconHelpers {
  getIcon: (name: string) => Promise<CustomIcon>;
  getIconList: () => Promise<{ name: string }[]>;
}

const ICONS: Record<string, string> = {
  logo:
    "M19.87 4.93A10 10 0 1 0 19.87 19.07A1.5 1.5 0 0 0 17.75 16.95A7 7 0 1 1 17.75 7.05" +
    "A1.5 1.5 0 0 0 19.87 4.93ZM9.4 10.9L17.44 10.9L16.22 9.68A1.1 1.1 0 0 1 17.78 8.12" +
    "L20.88 11.22A1.1 1.1 0 0 1 20.88 12.78L17.78 15.88A1.1 1.1 0 0 1 16.22 14.32" +
    "L17.44 13.1L9.4 13.1A1.1 1.1 0 0 1 9.4 10.9Z",
};

const iconsWindow = window as unknown as {
  customIcons?: Record<string, CustomIconHelpers>;
};

iconsWindow.customIcons ??= {};
iconsWindow.customIcons.calltrigger = {
  getIcon: async (name) => ({ path: ICONS[name] ?? "" }),
  getIconList: async () => Object.keys(ICONS).map((name) => ({ name })),
};
