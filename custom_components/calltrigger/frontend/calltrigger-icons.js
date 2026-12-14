// src/calltrigger-icons.ts
var e = { logo: "M19.87 4.93A10 10 0 1 0 19.87 19.07A1.5 1.5 0 0 0 17.75 16.95A7 7 0 1 1 17.75 7.05A1.5 1.5 0 0 0 19.87 4.93ZM9.4 10.9L17.44 10.9L16.22 9.68A1.1 1.1 0 0 1 17.78 8.12L20.88 11.22A1.1 1.1 0 0 1 20.88 12.78L17.78 15.88A1.1 1.1 0 0 1 16.22 14.32L17.44 13.1L9.4 13.1A1.1 1.1 0 0 1 9.4 10.9Z" }, t = window;
t.customIcons ??= {}, t.customIcons.calltrigger = {
	getIcon: async (t) => ({ path: e[t] ?? "" }),
	getIconList: async () => Object.keys(e).map((e) => ({ name: e }))
};
