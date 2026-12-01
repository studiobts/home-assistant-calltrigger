// node_modules/@lit/reactive-element/css-tag.js
var e = globalThis, t = e.ShadowRoot && (e.ShadyCSS === void 0 || e.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, n = Symbol(), r = /* @__PURE__ */ new WeakMap(), i = class {
	constructor(e, t, r) {
		if (this._$cssResult$ = !0, r !== n) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, n = this.t;
		if (t && e === void 0) {
			let t = n !== void 0 && n.length === 1;
			t && (e = r.get(n)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), t && r.set(n, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, a = (e) => new i(typeof e == "string" ? e : e + "", void 0, n), o = (e, ...t) => new i(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, n), s = (n, r) => {
	if (t) n.adoptedStyleSheets = r.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let t of r) {
		let r = document.createElement("style"), i = e.litNonce;
		i !== void 0 && r.setAttribute("nonce", i), r.textContent = t.cssText, n.appendChild(r);
	}
}, c = t ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return a(t);
})(e) : e, { is: l, defineProperty: u, getOwnPropertyDescriptor: ee, getOwnPropertyNames: te, getOwnPropertySymbols: ne, getPrototypeOf: re } = Object, d = globalThis, ie = d.trustedTypes, ae = ie ? ie.emptyScript : "", oe = d.reactiveElementPolyfillSupport, f = (e, t) => e, p = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? ae : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, se = (e, t) => !l(e, t), ce = {
	attribute: !0,
	type: String,
	converter: p,
	reflect: !1,
	useDefault: !1,
	hasChanged: se
};
Symbol.metadata ??= Symbol("metadata"), d.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var m = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = ce) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && u(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = ee(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? ce;
	}
	static _$Ei() {
		if (this.hasOwnProperty(f("elementProperties"))) return;
		let e = re(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(f("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(f("properties"))) {
			let e = this.properties, t = [...te(e), ...ne(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(c(e));
		} else e !== void 0 && t.push(c(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return s(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? p : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? p : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? se)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
m.elementStyles = [], m.shadowRootOptions = { mode: "open" }, m[f("elementProperties")] = /* @__PURE__ */ new Map(), m[f("finalized")] = /* @__PURE__ */ new Map(), oe?.({ ReactiveElement: m }), (d.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var h = globalThis, le = (e) => e, g = h.trustedTypes, ue = g ? g.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, _ = "$lit$", v = `lit$${Math.random().toFixed(9).slice(2)}$`, de = "?" + v, fe = `<${de}>`, y = document, b = () => y.createComment(""), x = (e) => e === null || typeof e != "object" && typeof e != "function", pe = Array.isArray, me = (e) => pe(e) || typeof e?.[Symbol.iterator] == "function", S = "[ 	\n\f\r]", C = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, he = /-->/g, ge = />/g, w = RegExp(`>|${S}(?:([^\\s"'>=/]+)(${S}*=${S}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), _e = /'/g, ve = /"/g, ye = /^(?:script|style|textarea|title)$/i, T = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), E = Symbol.for("lit-noChange"), D = Symbol.for("lit-nothing"), be = /* @__PURE__ */ new WeakMap(), O = y.createTreeWalker(y, 129);
function xe(e, t) {
	if (!pe(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return ue === void 0 ? t : ue.createHTML(t);
}
var Se = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = C;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === C ? c[1] === "!--" ? o = he : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = w) : (ye.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = w) : o = ge : o === w ? c[0] === ">" ? (o = i ?? C, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? w : c[3] === "\"" ? ve : _e) : o === ve || o === _e ? o = w : o === he || o === ge ? o = C : (o = w, i = void 0);
		let ee = o === w && e[t + 1].startsWith("/>") ? " " : "";
		a += o === C ? n + fe : l >= 0 ? (r.push(s), n.slice(0, l) + _ + n.slice(l) + v + ee) : n + v + (l === -2 ? t : ee);
	}
	return [xe(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, Ce = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = Se(t, n);
		if (this.el = e.createElement(l, r), O.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = O.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(_)) {
					let t = u[o++], n = i.getAttribute(e).split(v), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Te : r[1] === "?" ? Ee : r[1] === "@" ? De : j
					}), i.removeAttribute(e);
				} else e.startsWith(v) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (ye.test(i.tagName)) {
					let e = i.textContent.split(v), t = e.length - 1;
					if (t > 0) {
						i.textContent = g ? g.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], b()), O.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], b());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === de) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(v, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += v.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = y.createElement("template");
		return n.innerHTML = e, n;
	}
};
function k(e, t, n = e, r) {
	if (t === E) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = x(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = k(e, i._$AS(e, t.values), i, r)), t;
}
var we = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? y).importNode(t, !0);
		O.currentNode = r;
		let i = O.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new A(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Oe(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = O.nextNode(), a++);
		}
		return O.currentNode = y, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, A = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = D, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = k(this, e, t), x(e) ? e === D || e == null || e === "" ? (this._$AH !== D && this._$AR(), this._$AH = D) : e !== this._$AH && e !== E && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? me(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== D && x(this._$AH) ? this._$AA.nextSibling.data = e : this.T(y.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = Ce.createElement(xe(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new we(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = be.get(e.strings);
		return t === void 0 && be.set(e.strings, t = new Ce(e)), t;
	}
	k(t) {
		pe(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(b()), this.O(b()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = le(e).nextSibling;
			le(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, j = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = D, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = D;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = k(this, e, t, 0), a = !x(e) || e !== this._$AH && e !== E, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = k(this, r[n + o], t, o), s === E && (s = this._$AH[o]), a ||= !x(s) || s !== this._$AH[o], s === D ? e = D : e !== D && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === D ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, Te = class extends j {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === D ? void 0 : e;
	}
}, Ee = class extends j {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== D);
	}
}, De = class extends j {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = k(this, e, t, 0) ?? D) === E) return;
		let n = this._$AH, r = e === D && n !== D || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== D && (n === D || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Oe = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		k(this, e);
	}
}, ke = {
	M: _,
	P: v,
	A: de,
	C: 1,
	L: Se,
	R: we,
	D: me,
	V: k,
	I: A,
	H: j,
	N: Ee,
	U: De,
	B: Te,
	F: Oe
}, Ae = h.litHtmlPolyfillSupport;
Ae?.(Ce, A), (h.litHtmlVersions ??= []).push("3.3.3");
var je = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new A(t.insertBefore(b(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, Me = globalThis, M = class extends m {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = je(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return E;
	}
};
M._$litElement$ = !0, M.finalized = !0, Me.litElementHydrateSupport?.({ LitElement: M });
var Ne = Me.litElementPolyfillSupport;
Ne?.({ LitElement: M }), (Me.litElementVersions ??= []).push("4.2.2");
// src/api.ts
var N = "call_bridge", P = {
	info: (e) => e.callWS({ type: `${N}/info` }),
	listDefinitions: (e) => e.callWS({ type: `${N}/definitions/list` }),
	saveDefinition: (e, t) => e.callWS({
		type: `${N}/definitions/save`,
		definition: t
	}),
	deleteDefinition: (e, t) => e.callWS({
		type: `${N}/definitions/delete`,
		definition_id: t
	}),
	listDevices: (e) => e.callWS({ type: `${N}/devices/list` }),
	renameDevice: (e, t, n) => e.callWS({
		type: `${N}/devices/update`,
		device_id: t,
		name: n
	}),
	revokeDevice: (e, t) => e.callWS({
		type: `${N}/devices/revoke`,
		device_id: t
	}),
	deleteDevice: (e, t) => e.callWS({
		type: `${N}/devices/delete`,
		device_id: t
	}),
	testCall: (e, t, n) => e.callWS({
		type: `${N}/devices/test_call`,
		device_id: t,
		definition_id: n
	}),
	history: (e) => e.callWS({ type: `${N}/history` }),
	listUsers: async (e) => (await e.callWS({ type: "config/auth/list" })).filter((e) => !e.system_generated && e.is_active)
}, F = {
	doorbell: {
		label: "Doorbell",
		icon: "mdi:doorbell-video",
		priority: "high"
	},
	intrusion: {
		label: "Intrusion alarm",
		icon: "mdi:shield-alert",
		priority: "critical"
	},
	person: {
		label: "Person / vehicle detected",
		icon: "mdi:account-eye",
		priority: "normal"
	},
	fire: {
		label: "Fire / smoke",
		icon: "mdi:fire-alert",
		priority: "critical"
	},
	gas: {
		label: "Gas / CO",
		icon: "mdi:molecule-co",
		priority: "critical"
	},
	flood: {
		label: "Water leak",
		icon: "mdi:water-alert",
		priority: "high"
	},
	sos: {
		label: "SOS / assistance",
		icon: "mdi:account-alert",
		priority: "critical"
	},
	gate: {
		label: "Gate / access",
		icon: "mdi:gate",
		priority: "normal"
	},
	fault: {
		label: "Critical fault",
		icon: "mdi:alert-octagon",
		priority: "high"
	},
	delivery: {
		label: "Delivery",
		icon: "mdi:package-variant",
		priority: "normal"
	},
	custom: {
		label: "Custom",
		icon: "mdi:phone-ring",
		priority: "normal"
	}
}, Pe = [
	["critical", "Critical"],
	["high", "High"],
	["normal", "Normal"]
], Fe = {
	id: "hangup",
	kind: "hangup",
	label: "Hang up",
	style: "danger",
	visible_in: ["active"]
}, Ie = {
	id: "acknowledge",
	kind: "acknowledge",
	label: "I'm on it",
	style: "primary",
	visible_in: ["ringing", "active"]
}, Le = {
	id: "open",
	kind: "service",
	label: "Open",
	style: "primary",
	service: "lock.unlock",
	data: { entity_id: "" },
	visible_in: ["ringing", "active"],
	require_biometric: !0,
	close_call_after: !0
}, Re = (e, t) => {
	let n = { columns: [{ element: {
		type: "text",
		source: "title",
		style: "title"
	} }] }, r = (e) => ({ columns: t.filter((t) => t.visible_in?.includes(e)).map((e) => ({ element: {
		type: "button",
		action_id: e.id
	} })) }), i = e === "camera" ? {
		height: 3,
		columns: [{ element: {
			type: "snapshot",
			source: "snapshot"
		} }]
	} : {
		height: 2,
		columns: [{ element: {
			type: "text",
			source: "message",
			style: "body"
		} }]
	}, a = e === "camera" ? {
		height: 3,
		columns: [{ element: {
			type: "stream",
			camera_entity: ""
		} }]
	} : {
		height: 2,
		columns: [{ element: {
			type: "tts",
			source: "message"
		} }]
	};
	return {
		ringing: { rows: [
			n,
			i,
			r("ringing")
		].filter((e) => e.columns.length) },
		active: { rows: [
			n,
			a,
			r("active")
		].filter((e) => e.columns.length) }
	};
}, ze = [
	"doorbell",
	"person",
	"gate",
	"delivery",
	"intrusion",
	"sos"
], Be = ["doorbell", "gate"], Ve = (e, t) => {
	let n = F[e], r = ze.includes(e), i = [
		...Be.includes(e) ? [Le] : [],
		...n.priority === "critical" ? [Ie] : [],
		Fe
	];
	return {
		id: t,
		name: n.label,
		enabled: !0,
		type: e,
		priority: n.priority,
		triggers: [],
		conditions: [],
		targets: {
			device_ids: [],
			user_ids: []
		},
		ring: {
			timeout: 30,
			cooldown: 10,
			broadcast: !1,
			escalation: null
		},
		data_sources: [{
			id: "title",
			kind: "template",
			template: n.label
		}, r ? {
			id: "snapshot",
			kind: "snapshot",
			entity_id: ""
		} : {
			id: "message",
			kind: "template",
			template: ""
		}],
		screens: Re(r ? "camera" : "text", i),
		actions: i,
		options: { preview_on_lock_screen: !0 }
	};
}, I = o`
  :host {
    color: var(--primary-text-color);
    font-family: var(--ha-font-family-body, Roboto, sans-serif);
    font-size: 14px;
  }

  .card {
    background: var(--card-background-color, #fff);
    border: 1px solid var(--divider-color, #e0e0e0);
    border-radius: var(--ha-card-border-radius, 12px);
    padding: 16px;
  }

  .stack {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px;
  }

  .row > .grow {
    flex: 1 1 200px;
  }

  .spread {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 500;
  }

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 500;
  }

  .muted {
    color: var(--secondary-text-color);
    font-size: 13px;
  }

  .hint {
    color: var(--secondary-text-color);
    font-size: 12px;
    margin: 0;
  }

  /* Form fields --------------------------------------------------------- */

  label.field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 120px;
    font-size: 12px;
    color: var(--secondary-text-color);
  }

  input,
  select,
  textarea {
    box-sizing: border-box;
    width: 100%;
    padding: 8px 10px;
    border: 1px solid var(--divider-color, #ccc);
    border-radius: 6px;
    background: var(--input-fill-color, var(--secondary-background-color, #fafafa));
    color: var(--primary-text-color);
    font: inherit;
    font-size: 14px;
  }

  textarea {
    min-height: 72px;
    font-family: var(--ha-font-family-code, monospace);
  }

  input:focus,
  select:focus,
  textarea:focus {
    outline: 2px solid var(--primary-color);
    outline-offset: -1px;
  }

  label.check {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
  }

  label.check input {
    width: auto;
  }

  select.add {
    width: auto;
    align-self: flex-start;
    border-style: dashed;
    color: var(--primary-color);
    cursor: pointer;
  }

  /* Buttons ------------------------------------------------------------- */

  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 14px;
    border: 1px solid var(--divider-color, #ccc);
    border-radius: 18px;
    background: transparent;
    color: var(--primary-text-color);
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }

  button:hover {
    background: var(--secondary-background-color, #f0f0f0);
  }

  button.primary {
    background: var(--primary-color);
    border-color: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }

  button.danger {
    color: var(--error-color, #db4437);
  }

  button.icon {
    padding: 6px;
    border: none;
    border-radius: 50%;
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  /* Lists of editable items -------------------------------------------- */

  .item {
    border: 1px solid var(--divider-color, #e0e0e0);
    border-radius: 8px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .item-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 10px;
    background: var(--secondary-background-color, #eee);
    color: var(--secondary-text-color);
    font-size: 12px;
  }

  .badge.on {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }

  .badge.warn {
    background: var(--warning-color, #ffa600);
    color: #000;
  }

  pre {
    margin: 0;
    padding: 12px;
    border-radius: 6px;
    background: var(--secondary-background-color, #f5f5f5);
    font-family: var(--ha-font-family-code, monospace);
    font-size: 12px;
    overflow-x: auto;
  }

  ha-icon {
    --mdc-icon-size: 20px;
  }
`, L = {
	ATTRIBUTE: 1,
	CHILD: 2,
	PROPERTY: 3,
	BOOLEAN_ATTRIBUTE: 4,
	EVENT: 5,
	ELEMENT: 6
}, He = (e) => (...t) => ({
	_$litDirective$: e,
	values: t
}), Ue = class {
	constructor(e) {}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AT(e, t, n) {
		this._$Ct = e, this._$AM = t, this._$Ci = n;
	}
	_$AS(e, t) {
		return this.update(e, t);
	}
	update(e, t) {
		return this.render(...t);
	}
}, { I: We } = ke, Ge = (e) => e.strings === void 0, Ke = {}, qe = (e, t = Ke) => e._$AH = t, Je = He(class extends Ue {
	constructor(e) {
		if (super(e), e.type !== L.PROPERTY && e.type !== L.ATTRIBUTE && e.type !== L.BOOLEAN_ATTRIBUTE) throw Error("The `live` directive is not allowed on child or event bindings");
		if (!Ge(e)) throw Error("`live` bindings can only contain a single expression");
	}
	render(e) {
		return e;
	}
	update(e, [t]) {
		if (t === E || t === D) return t;
		let n = e.element, r = e.name;
		if (e.type === L.PROPERTY) {
			if (t === n[r]) return E;
		} else if (e.type === L.BOOLEAN_ATTRIBUTE) {
			if (!!t === n.hasAttribute(r)) return E;
		} else if (e.type === L.ATTRIBUTE && n.getAttribute(r) === t + "") return E;
		return qe(e), t;
	}
}), R = (e, t, n, r = {}) => T`
  <label class="field grow">
    ${e}
    <input
      .value=${t ?? ""}
      placeholder=${r.placeholder ?? ""}
      ?disabled=${r.disabled}
      @change=${(e) => n(e.target.value)}
    />
  </label>
`, z = (e, t, n, r = {}) => T`
  <label class="field">
    ${e}
    <input
      type="number"
      .value=${t === void 0 ? "" : String(t)}
      min=${r.min ?? D}
      step=${r.step ?? "any"}
      @change=${(e) => {
	let t = e.target.value;
	n(t === "" ? void 0 : Number(t));
}}
    />
  </label>
`, B = (e, t, n) => T`
  <label class="field grow">
    ${e}
    <textarea
      .value=${t ?? ""}
      @change=${(e) => n(e.target.value)}
    ></textarea>
  </label>
`, V = (e, t, n, r) => T`
  <label class="field">
    ${e}
    <select @change=${(e) => r(e.target.value)}>
      ${n.map(([e, n]) => T`<option value=${e} ?selected=${e === t}>${n}</option>`)}
    </select>
  </label>
`, H = (e, t, n) => T`
  <label class="check">
    <input
      type="checkbox"
      .checked=${t ?? !1}
      @change=${(e) => n(e.target.checked)}
    />
    ${e}
  </label>
`, U = (e, t, n, r) => T`
  <div class="field">
    <span class="muted">${e}</span>
    <div class="row">
      ${n.length === 0 ? T`<span class="hint">Nothing to choose yet.</span>` : n.map(([e, n]) => H(n, t.includes(e), (n) => r(n ? [...t, e] : t.filter((t) => t !== e))))}
    </div>
  </div>
`, W = (e, t) => e.states[t]?.attributes.friendly_name ?? t, G = (e, t, n, r, i) => {
	let a = Object.keys(e.states).filter((e) => r.length === 0 || r.includes(e.split(".")[0])).sort((t, n) => W(e, t).localeCompare(W(e, n)));
	if (r.length) return n && !a.includes(n) && a.unshift(n), T`
      <label class="field grow">
        ${t}
        <select @change=${(e) => i(e.target.value)}>
          <option value="" ?selected=${!n}>—</option>
          ${a.map((t) => T`<option value=${t} ?selected=${t === n}>
                ${W(e, t)}${W(e, t) === t ? "" : ` (${t})`}
              </option>`)}
        </select>
      </label>
    `;
	let o = (t, n) => {
		let r = t.target.value.trim();
		(!n || r in e.states) && i(r);
	};
	return T`
    <label class="field grow">
      ${t}
      <input
        list="entities-all"
        .value=${Je(n ?? "")}
        placeholder="domain.entity"
        @input=${(e) => o(e, !0)}
        @change=${(e) => o(e, !1)}
      />
      <datalist id="entities-all">
        ${a.map((t) => T`<option value=${t}>${W(e, t)}</option>`)}
      </datalist>
    </label>
  `;
}, K = (e, t, n, r = {}) => T`
  <button class="icon" title=${t} ?disabled=${r.disabled} @click=${n}>
    <ha-icon icon=${e}></ha-icon>
  </button>
`, q = (e, t, n) => T`
  <select
    class="add"
    @change=${(e) => {
	let t = e.target, r = t.value;
	t.value = "", r && n(r);
}}
  >
    <option value="">+ ${e}…</option>
    ${t.map(([e, t]) => T`<option value=${e}>${t}</option>`)}
  </select>
`, J = (e, t, n) => e.map((e, r) => r === t ? n : e), Y = (e, t) => e.filter((e, n) => n !== t), X = (e, t, n) => {
	let r = Math.min(Math.max(t + n, 0), e.length - 1), i = [...e], [a] = i.splice(t, 1);
	return i.splice(r, 0, a), i;
}, Ye = (e) => e.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "call", Z = (e, t) => {
	let n = new Set(t), r = e;
	for (let t = 2; n.has(r); t++) r = `${e}_${t}`;
	return r;
}, Xe = (e) => structuredClone(e), Ze = (e) => e ? new Date(e).toLocaleString() : "—", Q = class extends M {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definition: { attribute: !1 },
			devices: { attribute: !1 },
			users: { attribute: !1 },
			isNew: { type: Boolean }
		};
	}
	patch(e) {
		this.dispatchEvent(new CustomEvent("cb-definition-changed", {
			detail: {
				...this.definition,
				...e
			},
			bubbles: !0,
			composed: !0
		}));
	}
	get deviceOptions() {
		return this.devices.filter((e) => !e.revoked).map((e) => [e.id, e.name]);
	}
	get userOptions() {
		return this.users.map((e) => [e.id, e.name]);
	}
	static {
		this.styles = [I];
	}
}, Qe = [
	["service", "Run a Home Assistant action"],
	["acknowledge", "Take over (stop ringing elsewhere)"],
	["hangup", "Hang up"],
	["tel", "Phone call"],
	["url", "Open a link"]
], $e = [
	["primary", "Primary"],
	["secondary", "Secondary"],
	["danger", "Danger"]
], et = [["ringing", "Ringing screen"], ["active", "Active call screen"]], tt = class extends Q {
	_set(e, t) {
		this.patch({ actions: J(this.definition.actions, e, t) });
	}
	_services() {
		return Object.entries(this.hass.services).flatMap(([e, t]) => Object.keys(t).map((t) => `${e}.${t}`)).sort();
	}
	_kindFields(e, t) {
		switch (e.kind) {
			case "service": return T`
          <div class="row">
            <label class="field grow">
              Action
              <input
                list="services"
                .value=${e.service ?? ""}
                placeholder="lock.unlock"
                @change=${(n) => t({
				...e,
				service: n.target.value.trim()
			})}
              />
              <datalist id="services">
                ${this._services().map((e) => T`<option value=${e}></option>`)}
              </datalist>
            </label>
            ${R("Code field (optional)", e.code_field, (n) => t({
				...e,
				code_field: n || void 0
			}), { placeholder: "code" })}
          </div>
          ${B("Data (JSON)", JSON.stringify(e.data ?? {}, null, 2), (n) => {
				try {
					t({
						...e,
						data: n.trim() ? JSON.parse(n) : {}
					});
				} catch {
					alert("Invalid JSON");
				}
			})}
          <p class="hint">
            With a code field, the app asks for a code (e.g. the alarm PIN) and puts it in that
            data field. The action runs with the permissions of the phone's user.
          </p>
        `;
			case "tel": return R("Phone number", e.target, (n) => t({
				...e,
				target: n
			}), { placeholder: "112" });
			case "url": return R("Link", e.target, (n) => t({
				...e,
				target: n
			}), { placeholder: "https://…" });
			default: return "";
		}
	}
	render() {
		let e = this.definition.actions;
		return T`
      <div class="stack">
        <p class="hint">Actions become buttons that you place on the screens.</p>
        ${e.map((t, n) => T`
            <div class="item">
              <div class="item-head">
                <span class="badge">${Qe.find(([e]) => e === t.kind)?.[1]}</span>
                <span>
                  ${K("mdi:arrow-up", "Move up", () => this.patch({ actions: X(e, n, -1) }), { disabled: n === 0 })}
                  ${K("mdi:arrow-down", "Move down", () => this.patch({ actions: X(e, n, 1) }), { disabled: n === e.length - 1 })}
                  ${K("mdi:delete", "Remove", () => this.patch({ actions: Y(e, n) }))}
                </span>
              </div>
              <div class="row">
                ${R("Label", t.label, (e) => this._set(n, {
			...t,
			label: e
		}))}
                ${R("Id", t.id, (e) => this._set(n, {
			...t,
			id: e
		}))}
                ${R("Icon", t.icon, (e) => this._set(n, {
			...t,
			icon: e || void 0
		}), { placeholder: "mdi:lock-open" })}
                ${V("Style", t.style ?? "secondary", $e, (e) => this._set(n, {
			...t,
			style: e
		}))}
              </div>
              ${this._kindFields(t, (e) => this._set(n, e))}
              ${U("Shown on", t.visible_in ?? ["active"], et, (e) => this._set(n, {
			...t,
			visible_in: e
		}))}
              <div class="row">
                ${H("Ask for confirmation", t.require_confirm, (e) => this._set(n, {
			...t,
			require_confirm: e
		}))}
                ${H("Require fingerprint / unlock", t.require_biometric, (e) => this._set(n, {
			...t,
			require_biometric: e
		}))}
                ${H("End the call afterwards", t.close_call_after, (e) => this._set(n, {
			...t,
			close_call_after: e
		}))}
              </div>
              ${U("Only on these devices (none: all)", t.device_ids ?? [], this.deviceOptions, (e) => this._set(n, {
			...t,
			device_ids: e.length ? e : void 0
		}))}
            </div>
          `)}
        ${q("Add action", Qe, (t) => {
			let n = Qe.find(([e]) => e === t)[1], r = {
				id: Z(t, e.map((e) => e.id)),
				kind: t,
				label: n,
				visible_in: ["active"],
				...t === "service" ? {
					service: "",
					data: {}
				} : {}
			};
			this.patch({ actions: [...e, r] });
		})}
      </div>
    `;
	}
};
customElements.define("cb-actions-section", tt);
// src/editor/sections/activation-section.ts
var nt = [
	["state", "Entity changes state"],
	["numeric", "Numeric value in range"],
	["pressed", "Event / button entity pressed"],
	["event", "Home Assistant event"]
], rt = [["state", "Entity is in a state"], ["time", "Time window"]], it = {
	state: {
		kind: "state",
		entity_id: ""
	},
	numeric: {
		kind: "numeric",
		entity_id: ""
	},
	pressed: {
		kind: "pressed",
		entity_id: ""
	},
	event: {
		kind: "event",
		event_type: ""
	}
}, at = {
	state: {
		kind: "state",
		entity_id: "",
		state: ""
	},
	time: {
		kind: "time",
		after: "22:00",
		before: "07:00"
	}
}, ot = (e) => e || void 0, st = class extends Q {
	_setTrigger(e, t) {
		this.patch({ triggers: J(this.definition.triggers, e, t) });
	}
	_setCondition(e, t) {
		this.patch({ conditions: J(this.definition.conditions, e, t) });
	}
	_triggerFields(e, t) {
		switch (e.kind) {
			case "state": return T`<div class="row">
          ${G(this.hass, "Entity", e.entity_id, [], (n) => t({
				...e,
				entity_id: n
			}))}
          ${R("From (optional)", e.from, (n) => t({
				...e,
				from: ot(n)
			}), { placeholder: "any" })}
          ${R("To (optional)", e.to, (n) => t({
				...e,
				to: ot(n)
			}), { placeholder: "any" })}
        </div>`;
			case "numeric": return T`<div class="row">
          ${G(this.hass, "Entity", e.entity_id, [], (n) => t({
				...e,
				entity_id: n
			}))}
          ${z("Above", e.above, (n) => t({
				...e,
				above: n
			}))}
          ${z("Below", e.below, (n) => t({
				...e,
				below: n
			}))}
        </div>`;
			case "pressed": return T`<div class="row">
          ${G(this.hass, "Entity", e.entity_id, [
				"event",
				"button",
				"input_button"
			], (n) => t({
				...e,
				entity_id: n
			}))}
        </div>`;
			case "event": return T`<div class="row">
          ${R("Event type", e.event_type, (n) => t({
				...e,
				event_type: n
			}))}
          ${B("Event data to match (JSON, optional)", e.event_data ? JSON.stringify(e.event_data) : "", (n) => {
				try {
					t({
						...e,
						event_data: n.trim() ? JSON.parse(n) : void 0
					});
				} catch {
					alert("Invalid JSON");
				}
			})}
        </div>`;
		}
	}
	_conditionFields(e, t) {
		return e.kind === "state" ? T`<div class="row">
        ${G(this.hass, "Entity", e.entity_id, [], (n) => t({
			...e,
			entity_id: n
		}))}
        ${R("State", e.state, (n) => t({
			...e,
			state: n
		}))}
      </div>` : T`<div class="row">
      <label class="field">
        After
        <input type="time" .value=${e.after ?? ""} @change=${(n) => t({
			...e,
			after: n.target.value
		})} />
      </label>
      <label class="field">
        Before
        <input type="time" .value=${e.before ?? ""} @change=${(n) => t({
			...e,
			before: n.target.value
		})} />
      </label>
    </div>`;
	}
	render() {
		let e = this.definition;
		return T`
      <div class="stack">
        <h3>Triggers</h3>
        <p class="hint">The call starts when any trigger fires and every condition is true.</p>
        ${e.triggers.map((t, n) => T`
            <div class="item">
              <div class="item-head">
                <span class="badge">${nt.find(([e]) => e === t.kind)?.[1]}</span>
                ${K("mdi:delete", "Remove", () => this.patch({ triggers: Y(e.triggers, n) }))}
              </div>
              ${this._triggerFields(t, (e) => this._setTrigger(n, e))}
            </div>
          `)}
        ${q("Add trigger", nt, (t) => this.patch({ triggers: [...e.triggers, { ...it[t] }] }))}

        <h3>Conditions</h3>
        ${e.conditions.map((t, n) => T`
            <div class="item">
              <div class="item-head">
                <span class="badge">${rt.find(([e]) => e === t.kind)?.[1]}</span>
                ${K("mdi:delete", "Remove", () => this.patch({ conditions: Y(e.conditions, n) }))}
              </div>
              ${this._conditionFields(t, (e) => this._setCondition(n, e))}
            </div>
          `)}
        ${q("Add condition", rt, (t) => this.patch({ conditions: [...e.conditions, { ...at[t] }] }))}

        <h3>From an automation</h3>
        <p class="hint">
          For complex cases, start the call from an automation. Panel conditions do not apply
          then: the automation decides.
        </p>
        <pre>action: call_bridge.trigger_call
data:
  call_id: ${e.id}
  variables: {}        # optional, used by the templates
  overrides: {}        # optional, e.g. camera_entity: camera.garage</pre>
      </div>
    `;
	}
};
customElements.define("cb-activation-section", st);
// src/editor/sections/data-section.ts
var ct = [
	["snapshot", "Camera snapshot"],
	["template", "Text template"],
	["active_entities", "Active entities"]
], lt = {
	snapshot: {
		id: "snapshot",
		kind: "snapshot",
		entity_id: ""
	},
	template: {
		id: "text",
		kind: "template",
		template: ""
	},
	active_entities: {
		id: "entities",
		kind: "active_entities",
		entity_ids: [],
		state: "on"
	}
}, ut = class extends Q {
	_set(e, t) {
		this.patch({ data_sources: J(this.definition.data_sources, e, t) });
	}
	_fields(e, t) {
		switch (e.kind) {
			case "snapshot": return G(this.hass, "Camera", e.entity_id, ["camera"], (n) => t({
				...e,
				entity_id: n
			}));
			case "template": return T`
          ${B("Template", e.template, (n) => t({
				...e,
				template: n
			}))}
          <p class="hint">
            Jinja template. Variables passed to <code>trigger_call</code> are available, e.g.
            <code>{{ message }}</code>.
          </p>
        `;
			case "active_entities": return T`<div class="row">
          ${R("Entities (comma separated)", e.entity_ids.join(", "), (n) => t({
				...e,
				entity_ids: n.split(",").map((e) => e.trim()).filter(Boolean)
			}))}
          ${R("Active state", e.state, (n) => t({
				...e,
				state: n
			}), { placeholder: "on" })}
        </div>`;
		}
	}
	render() {
		let e = this.definition.data_sources;
		return T`
      <div class="stack">
        <p class="hint">
          Collected when the call starts. Screen elements show them by their id. Short texts
          travel in the push, so the ringing screen can show them at once.
        </p>
        ${e.map((t, n) => T`
            <div class="item">
              <div class="item-head">
                <span class="badge">${ct.find(([e]) => e === t.kind)?.[1]}</span>
                ${K("mdi:delete", "Remove", () => this.patch({ data_sources: Y(e, n) }))}
              </div>
              <div class="row">${R("Id", t.id, (e) => this._set(n, {
			...t,
			id: e
		}))}</div>
              ${this._fields(t, (e) => this._set(n, e))}
            </div>
          `)}
        ${q("Add data source", ct, (t) => {
			let n = { ...lt[t] };
			n.id = Z(n.id, e.map((e) => e.id)), this.patch({ data_sources: [...e, n] });
		})}
      </div>
    `;
	}
};
customElements.define("cb-data-section", ut);
// src/editor/sections/general-section.ts
var dt = Object.keys(F).map((e) => [e, F[e].label]), ft = class extends Q {
	render() {
		let e = this.definition;
		return T`
      <div class="stack">
        <div class="row">
          ${R("Name", e.name, (e) => this.patch(this.isNew ? {
			name: e,
			id: Ye(e)
		} : { name: e }))}
          ${R("Id", e.id, (e) => this.patch({ id: e }), { disabled: !this.isNew })}
        </div>
        <p class="hint">
          The id is used by <code>call_bridge.trigger_call</code> and cannot be changed after
          saving.
        </p>
        <div class="row">
          ${V("Type", e.type, dt, (e) => this.patch({ type: e }))}
          ${V("Priority", e.priority, Pe, (e) => this.patch({ priority: e }))}
        </div>
        ${H("Enabled", e.enabled, (e) => this.patch({ enabled: e }))}

        <h3>Stream preview while ringing</h3>
        <p class="hint">
          On Android the stream can start before the answer, muted. iOS shows it only after the
          answer.
        </p>
        ${H("Show the preview on the lock screen", e.options.preview_on_lock_screen, (t) => this.patch({ options: {
			...e.options,
			preview_on_lock_screen: t
		} }))}
        <div class="row">
          ${G(this.hass, "Low resolution camera for the preview (optional)", e.options.preview_stream_entity, ["camera"], (t) => this.patch({ options: {
			...e.options,
			preview_stream_entity: t || void 0
		} }))}
        </div>
      </div>
    `;
	}
};
customElements.define("cb-general-section", ft);
// src/editor/sections/recipients-section.ts
var pt = class extends Q {
	_targets(e, t) {
		return T`
      ${U("Devices", e.device_ids, this.deviceOptions, (n) => t({
			...e,
			device_ids: n
		}))}
      ${U("Users (all their devices)", e.user_ids, this.userOptions, (n) => t({
			...e,
			user_ids: n
		}))}
    `;
	}
	render() {
		let e = this.definition, t = e.ring, n = t.escalation;
		return T`
      <div class="stack">
        <h3>Recipients</h3>
        <p class="hint">With no device and no user selected, every paired device rings.</p>
        ${this._targets(e.targets, (e) => this.patch({ targets: e }))}

        <h3>Ringing</h3>
        <div class="row">
          ${z("Timeout (s)", t.timeout, (e) => this.patch({ ring: {
			...t,
			timeout: e
		} }), { min: 5 })}
          ${z("Cooldown (s)", t.cooldown, (e) => this.patch({ ring: {
			...t,
			cooldown: e
		} }), { min: 0 })}
          ${R("Ringtone", t.ringtone, (e) => this.patch({ ring: {
			...t,
			ringtone: e || void 0
		} }), { placeholder: "default" })}
        </div>
        <p class="hint">The cooldown ignores new triggers for a while after a call starts.</p>
        ${H("Keep ringing on the other devices after an answer (broadcast)", t.broadcast, (e) => this.patch({ ring: {
			...t,
			broadcast: e
		} }))}

        <h3>Escalation</h3>
        ${H("If nobody answers, call other recipients", !!n, (e) => this.patch({ ring: {
			...t,
			escalation: e ? {
				targets: {
					device_ids: [],
					user_ids: []
				},
				timeout: t.timeout
			} : null
		} }))}
        ${n ? T`
              <div class="item">
                ${this._targets(n.targets, (e) => this.patch({ ring: {
			...t,
			escalation: {
				...n,
				targets: e
			}
		} }))}
                <div class="row">
                  ${z("Escalation timeout (s)", n.timeout, (e) => this.patch({ ring: {
			...t,
			escalation: {
				...n,
				timeout: e
			}
		} }))}
                </div>
              </div>
            ` : ""}
      </div>
    `;
	}
};
customElements.define("cb-recipients-section", pt);
// src/editor/sections/screens-section.ts
var mt = [
	["stream", "Live stream"],
	["snapshot", "Snapshot"],
	["image", "Image"],
	["text", "Text"],
	["tts", "Read aloud (TTS)"],
	["entity", "Entity state"],
	["entity_list", "Entity list"],
	["countdown", "Countdown"],
	["button", "Button"],
	["spacer", "Space"],
	["divider", "Divider"]
], ht = [
	["title", "Title"],
	["body", "Body"],
	["warning", "Warning"]
], gt = [[
	"ringing",
	"Ringing",
	"Shown while the phone rings, before the answer."
], [
	"active",
	"Active call",
	"Shown after the answer."
]], _t = class extends Q {
	static {
		this.properties = {
			...Q.properties,
			_screen: { state: !0 }
		};
	}
	constructor() {
		super(), this._screen = "ringing";
	}
	get _rows() {
		return this.definition.screens[this._screen]?.rows ?? [];
	}
	_setRows(e) {
		this.patch({ screens: {
			...this.definition.screens,
			[this._screen]: { rows: e }
		} });
	}
	_setColumn(e, t, n) {
		let r = this._rows[e];
		this._setRows(J(this._rows, e, {
			...r,
			columns: J(r.columns, t, n)
		}));
	}
	_sources(e) {
		return [["", "—"], ...this.definition.data_sources.filter((t) => e.includes(t.kind)).map((e) => [e.id, e.id])];
	}
	_elementFields(e, t) {
		let n = (n, r = "Data source") => V(r, e.source ?? "", this._sources(n), (n) => t({
			...e,
			source: n || void 0
		}));
		switch (e.type) {
			case "stream": return T`${G(this.hass, "Camera", e.camera_entity, ["camera"], (n) => t({
				...e,
				camera_entity: n
			}))}
          ${H("Muted", e.muted, (n) => t({
				...e,
				muted: n
			}))}`;
			case "snapshot": return n(["snapshot"]);
			case "image": return T`${G(this.hass, "Image entity", e.image_entity, ["image"], (n) => t({
				...e,
				image_entity: n || void 0
			}))}
          ${R("or URL", e.url, (n) => t({
				...e,
				url: n || void 0
			}))}`;
			case "text": return T`${n(["template"])}
          ${R("or static text", e.text, (n) => t({
				...e,
				text: n || void 0
			}))}
          ${V("Style", e.style ?? "body", ht, (n) => t({
				...e,
				style: n
			}))}`;
			case "tts": return T`${n(["template"], "Text to read")}
          ${R("or static text", e.text, (n) => t({
				...e,
				text: n || void 0
			}))}`;
			case "entity": return G(this.hass, "Entity", e.entity_id, [], (n) => t({
				...e,
				entity_id: n
			}));
			case "entity_list": return T`${n(["active_entities"])}
          ${R("or entities (comma separated)", e.entity_ids?.join(", "), (n) => t({
				...e,
				entity_ids: n ? n.split(",").map((e) => e.trim()).filter(Boolean) : void 0
			}))}`;
			case "countdown": return z("Seconds", e.seconds, (n) => t({
				...e,
				seconds: n
			}), { min: 1 });
			case "button": return V("Action", e.action_id ?? "", [["", "—"], ...this.definition.actions.map((e) => [e.id, e.label])], (n) => t({
				...e,
				action_id: n || void 0
			}));
			default: return "";
		}
	}
	_renderColumn(e, t, n, r) {
		let i = n.element, a = (r) => this._setColumn(e, t, {
			...n,
			element: r
		}), o = this._rows[e];
		return T`
      <div class="column">
        <div class="item-head">
          ${V("Element", i.type, mt, (e) => a({ type: e }))}
          <span>
            ${K("mdi:arrow-left", "Move left", () => this._setRows(J(this._rows, e, {
			...o,
			columns: X(o.columns, t, -1)
		})), { disabled: t === 0 })}
            ${K("mdi:arrow-right", "Move right", () => this._setRows(J(this._rows, e, {
			...o,
			columns: X(o.columns, t, 1)
		})), { disabled: t === r - 1 })}
            ${K("mdi:close", "Remove", () => this._setRows(J(this._rows, e, {
			...o,
			columns: Y(o.columns, t)
		})), { disabled: r === 1 })}
          </span>
        </div>
        <div class="row">
          ${this._elementFields(i, a)}
          ${r > 1 ? z("Width", n.span ?? 1, (r) => this._setColumn(e, t, {
			...n,
			span: r
		}), {
			min: 1,
			step: 1
		}) : ""}
        </div>
      </div>
    `;
	}
	render() {
		let e = this._rows, t = gt.find(([e]) => e === this._screen);
		return T`
      <div class="stack">
        <div class="row">
          ${gt.map(([e, t]) => T`<button class=${this._screen === e ? "primary" : ""} @click=${() => this._screen = e}>${t}</button>`)}
        </div>
        <p class="hint">${t[2]} Rows are stacked from top to bottom; each row has 1 to 4 columns.</p>

        ${e.map((t, n) => T`
            <div class="item">
              <div class="item-head">
                <strong>Row ${n + 1}</strong>
                <span>
                  ${K("mdi:arrow-up", "Move up", () => this._setRows(X(e, n, -1)), { disabled: n === 0 })}
                  ${K("mdi:arrow-down", "Move down", () => this._setRows(X(e, n, 1)), { disabled: n === e.length - 1 })}
                  ${K("mdi:delete", "Remove row", () => this._setRows(Y(e, n)))}
                </span>
              </div>
              <div class="row">
                ${z("Height (relative, empty: fit content)", t.height, (r) => this._setRows(J(e, n, {
			...t,
			height: r
		})), { min: 1 })}
              </div>
              <div class="columns">
                ${t.columns.map((e, r) => this._renderColumn(n, r, e, t.columns.length))}
              </div>
              ${t.columns.length < 4 ? q("Add column", mt, (r) => this._setRows(J(e, n, {
			...t,
			columns: [...t.columns, { element: { type: r } }]
		}))) : ""}
            </div>
          `)}
        ${q("Add row", mt, (t) => this._setRows([...e, { columns: [{ element: { type: t } }] }]))}
      </div>
    `;
	}
	static {
		this.styles = [I, o`
      .columns {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .column {
        flex: 1 1 260px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px;
        border-radius: 6px;
        background: var(--secondary-background-color, #f5f5f5);
      }
    `];
	}
};
customElements.define("cb-screens-section", _t);
// src/editor/call-editor.ts
var vt = [
	["general", "General"],
	["activation", "Activation"],
	["recipients", "Recipients & ring"],
	["data", "Data"],
	["actions", "Actions"],
	["screens", "Screens"]
], yt = /^[a-z0-9_]+$/, bt = class extends M {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definition: { attribute: !1 },
			definitions: { attribute: !1 },
			devices: { attribute: !1 },
			users: { attribute: !1 },
			isNew: { type: Boolean },
			_draft: { state: !0 },
			_section: { state: !0 },
			_dirty: { state: !0 },
			_saving: { state: !0 },
			_error: { state: !0 }
		};
	}
	constructor() {
		super(), this._section = "general", this._dirty = !1, this._saving = !1;
	}
	willUpdate(e) {
		e.has("definition") && e.get("definition") !== this.definition && (this._draft = this.definition, this._dirty = !1);
	}
	_onChange(e) {
		this._draft = e.detail, this._dirty = !0, this._error = void 0;
	}
	_validate() {
		let { id: e, name: t } = this._draft;
		if (!t.trim()) return "The call needs a name.";
		if (!yt.test(e)) return "The id may only contain lowercase letters, digits and _.";
		if (this.isNew && this.definitions.some((t) => t.id === e)) return `The id "${e}" is already used.`;
	}
	async _save() {
		if (this._error = this._validate(), !this._error) {
			this._saving = !0;
			try {
				await P.saveDefinition(this.hass, this._draft), this._close();
			} catch (e) {
				this._error = e.message ?? String(e);
			} finally {
				this._saving = !1;
			}
		}
	}
	_cancel() {
		(!this._dirty || confirm("Discard the changes?")) && this._close();
	}
	_close() {
		this.dispatchEvent(new CustomEvent("cb-close", {
			bubbles: !0,
			composed: !0
		}));
	}
	render() {
		let e = F[this._draft.type];
		return T`
      <div class="stack" @cb-definition-changed=${this._onChange}>
        <div class="spread header">
          <div class="title">
            <ha-icon icon=${e?.icon ?? "mdi:phone-ring"}></ha-icon>
            <h2>${this.isNew ? "New call" : this._draft.name}</h2>
          </div>
          <div class="row">
            <button @click=${this._cancel}>Cancel</button>
            <button class="primary" ?disabled=${this._saving} @click=${this._save}>Save</button>
          </div>
        </div>
        ${this._error ? T`<div class="card error">${this._error}</div>` : ""}

        <nav class="sections">
          ${vt.map(([e, t]) => T`
              <button
                class=${this._section === e ? "primary" : ""}
                @click=${() => this._section = e}
              >
                ${t}
              </button>
            `)}
        </nav>

        <div class="card">${this._renderSection()}</div>
      </div>
    `;
	}
	_renderSection() {
		let e = this._draft;
		switch (this._section) {
			case "general": return T`<cb-general-section .hass=${this.hass} .definition=${e} .devices=${this.devices} .users=${this.users} .isNew=${this.isNew}></cb-general-section>`;
			case "activation": return T`<cb-activation-section .hass=${this.hass} .definition=${e} .devices=${this.devices} .users=${this.users}></cb-activation-section>`;
			case "recipients": return T`<cb-recipients-section .hass=${this.hass} .definition=${e} .devices=${this.devices} .users=${this.users}></cb-recipients-section>`;
			case "data": return T`<cb-data-section .hass=${this.hass} .definition=${e} .devices=${this.devices} .users=${this.users}></cb-data-section>`;
			case "actions": return T`<cb-actions-section .hass=${this.hass} .definition=${e} .devices=${this.devices} .users=${this.users}></cb-actions-section>`;
			case "screens": return T`<cb-screens-section .hass=${this.hass} .definition=${e} .devices=${this.devices} .users=${this.users}></cb-screens-section>`;
		}
	}
	static {
		this.styles = [I, o`
      .header {
        flex-wrap: wrap;
      }

      .title {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .title ha-icon {
        --mdc-icon-size: 28px;
        color: var(--primary-color);
      }

      .sections {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .error {
        color: var(--error-color);
      }
    `];
	}
};
customElements.define("cb-call-editor", bt);
// src/views/events.ts
var xt = (e) => {
	e.dispatchEvent(new CustomEvent("cb-changed", {
		bubbles: !0,
		composed: !0
	}));
}, $ = (e) => {
	alert(e.message ?? String(e));
}, St = class extends M {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definitions: { attribute: !1 },
			devices: { attribute: !1 },
			_picking: { state: !0 }
		};
	}
	constructor() {
		super(), this._picking = !1;
	}
	_ids() {
		return this.definitions.map((e) => e.id);
	}
	_edit(e, t) {
		this.dispatchEvent(new CustomEvent("cb-edit", {
			detail: {
				definition: e,
				isNew: t
			},
			bubbles: !0,
			composed: !0
		}));
	}
	_create(e) {
		this._picking = !1;
		let t = Z(Ye(F[e].label), this._ids());
		this._edit(Ve(e, t), !0);
	}
	_duplicate(e) {
		let t = Xe(e);
		t.id = Z(`${e.id}_copy`, this._ids()), t.name = `${e.name} (copy)`, this._edit(t, !0);
	}
	async _toggle(e) {
		try {
			await P.saveDefinition(this.hass, {
				...e,
				enabled: !e.enabled
			}), xt(this);
		} catch (e) {
			$(e);
		}
	}
	async _delete(e) {
		if (confirm(`Delete the call "${e.name}"?`)) try {
			await P.deleteDefinition(this.hass, e.id), xt(this);
		} catch (e) {
			$(e);
		}
	}
	async _test(e, t) {
		try {
			await P.testCall(this.hass, t, e.id);
		} catch (e) {
			$(e);
		}
	}
	render() {
		let e = this.devices.filter((e) => !e.revoked);
		return T`
      <div class="stack">
        <div class="spread">
          <h2>Calls</h2>
          <button class="primary" @click=${() => this._picking = !this._picking}>
            <ha-icon icon="mdi:plus"></ha-icon>New call
          </button>
        </div>

        ${this._picking ? T`
              <div class="card stack">
                <h3>Choose a type</h3>
                <p class="hint">The type fills in a starting configuration; everything stays editable.</p>
                <div class="types">
                  ${Object.keys(F).map((e) => T`
                      <button class="type" @click=${() => this._create(e)}>
                        <ha-icon icon=${F[e].icon}></ha-icon>
                        ${F[e].label}
                      </button>
                    `)}
                </div>
              </div>
            ` : D}

        ${this.definitions.length === 0 ? T`<div class="card muted">No calls yet. Create the first one with "New call".</div>` : this.definitions.map((t) => T`
                <div class="card call ${t.enabled ? "" : "disabled"}">
                  <ha-icon class="type-icon" icon=${F[t.type]?.icon ?? "mdi:phone-ring"}></ha-icon>
                  <div class="info">
                    <div class="name">${t.name}</div>
                    <div class="muted">
                      ${F[t.type]?.label ?? t.type} ·
                      ${t.triggers.length} trigger(s) ·
                      <code>${t.id}</code>
                    </div>
                  </div>
                  <div class="tools">
                  <span class="badge ${t.priority === "critical" ? "warn" : ""}">
                    ${t.priority}
                  </span>
                  ${e.length ? T`
                        <select
                          title="Test call"
                          @change=${(e) => {
			let n = e.target;
			n.value && this._test(t, n.value), n.value = "";
		}}
                        >
                          <option value="">Test on…</option>
                          ${e.map((e) => T`<option value=${e.id}>${e.name}</option>`)}
                        </select>
                      ` : D}
                  ${K(t.enabled ? "mdi:toggle-switch" : "mdi:toggle-switch-off-outline", t.enabled ? "Disable" : "Enable", () => void this._toggle(t))}
                  ${K("mdi:pencil", "Edit", () => this._edit(Xe(t), !1))}
                  ${K("mdi:content-copy", "Duplicate", () => this._duplicate(t))}
                  ${K("mdi:delete", "Delete", () => void this._delete(t))}
                  </div>
                </div>
              `)}
      </div>
    `;
	}
	static {
		this.styles = [I, o`
      .types {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 8px;
      }

      .type {
        justify-content: flex-start;
        border-radius: 8px;
        padding: 10px 12px;
      }

      .call {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }

      .tools {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-left: auto;
      }

      .call.disabled {
        opacity: 0.6;
      }

      .type-icon {
        --mdc-icon-size: 28px;
        color: var(--primary-color);
      }

      .info {
        flex: 1 1 200px;
        min-width: 0;
      }

      .name {
        font-weight: 500;
      }

      .call select {
        width: auto;
      }
    `];
	}
};
customElements.define("cb-calls-view", St);
// src/views/devices-view.ts
var Ct = class extends M {
	static {
		this.properties = {
			hass: { attribute: !1 },
			devices: { attribute: !1 },
			users: { attribute: !1 },
			definitions: { attribute: !1 }
		};
	}
	async _run(e) {
		try {
			await e(), xt(this);
		} catch (e) {
			$(e);
		}
	}
	_rename(e) {
		let t = prompt("Device name", e.name)?.trim();
		t && t !== e.name && this._run(() => P.renameDevice(this.hass, e.id, t));
	}
	_revoke(e) {
		confirm(`Revoke "${e.name}"? It will stop receiving calls.`) && this._run(() => P.revokeDevice(this.hass, e.id));
	}
	_delete(e) {
		confirm(`Delete "${e.name}"? The phone must be paired again to receive calls.`) && this._run(() => P.deleteDevice(this.hass, e.id));
	}
	_userName(e) {
		return this.users.find((t) => t.id === e)?.name ?? e;
	}
	render() {
		return T`
      <div class="stack">
        <h2>Devices</h2>
        <p class="hint">
          Phones appear here after logging in to this Home Assistant from the Call Bridge app.
        </p>
        ${this.devices.length === 0 ? T`<div class="card muted">No devices paired yet.</div>` : this.devices.map((e) => T`
                <div class="card device ${e.revoked ? "revoked" : ""}">
                  <ha-icon icon=${e.platform === "ios" ? "mdi:apple-ios" : "mdi:android"}></ha-icon>
                  <div class="info">
                    <div class="name">
                      ${e.name}
                      ${e.revoked ? T`<span class="badge warn">revoked</span>` : D}
                      ${!e.revoked && !e.push_ready ? T`<span class="badge warn" title="This phone cannot ring">no push</span>` : D}
                      <span class="badge ${e.plan === "pro" ? "on" : ""}">${e.plan}</span>
                    </div>
                    <div class="muted">
                      ${this._userName(e.user_id)} · app ${e.app_version} · last seen
                      ${Ze(e.last_seen)}
                    </div>
                  </div>
                  <div class="tools">
                  ${K("mdi:pencil", "Rename", () => this._rename(e))}
                  ${e.revoked ? D : K("mdi:cancel", "Revoke", () => this._revoke(e))}
                  ${K("mdi:delete", "Delete", () => this._delete(e))}
                  </div>
                </div>
              `)}
      </div>
    `;
	}
	static {
		this.styles = [I, o`
      .device {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }

      .tools {
        display: flex;
        gap: 4px;
        margin-left: auto;
      }

      .device.revoked {
        opacity: 0.6;
      }

      .info {
        flex: 1 1 200px;
        min-width: 0;
      }

      .name {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 500;
      }
    `];
	}
};
customElements.define("cb-devices-view", Ct);
// src/views/history-view.ts
var wt = {
	ringing: "mdi:phone-ring",
	answered: "mdi:phone-in-talk",
	ended: "mdi:phone-hangup",
	declined: "mdi:phone-remove",
	missed: "mdi:phone-missed",
	cancelled: "mdi:phone-cancel"
}, Tt = class extends M {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definitions: { attribute: !1 },
			devices: { attribute: !1 },
			_calls: { state: !0 }
		};
	}
	constructor() {
		super(), this._calls = [];
	}
	connectedCallback() {
		super.connectedCallback(), this._load();
	}
	async _load() {
		try {
			this._calls = await P.history(this.hass);
		} catch (e) {
			$(e);
		}
	}
	_definitionName(e) {
		return this.definitions.find((t) => t.id === e)?.name ?? e;
	}
	_deviceName(e) {
		return e && this.devices.find((t) => t.id === e)?.name || "—";
	}
	render() {
		return T`
      <div class="stack">
        <div class="spread">
          <h2>History</h2>
          ${K("mdi:refresh", "Refresh", () => void this._load())}
        </div>
        <p class="hint">Recent calls since the last Home Assistant restart.</p>
        ${this._calls.length === 0 ? T`<div class="card muted">No calls yet.</div>` : T`
              <div class="card list">
                ${this._calls.map((e) => T`
                    <div class="entry">
                      <ha-icon icon=${wt[e.state] ?? "mdi:phone"}></ha-icon>
                      <div class="info">
                        <div>${this._definitionName(e.definition_id)}</div>
                        <div class="muted">
                          ${Ze(e.started_at)} · ${e.state} · answered by
                          ${this._deviceName(e.answered_by)}
                        </div>
                      </div>
                    </div>
                  `)}
              </div>
            `}
      </div>
    `;
	}
	static {
		this.styles = [I, o`
      .list {
        padding: 0;
      }

      .entry {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--divider-color);
      }

      .entry:last-child {
        border-bottom: none;
      }
    `];
	}
};
customElements.define("cb-history-view", Tt);
// src/call-bridge-panel.ts
var Et = [
	[
		"calls",
		"Calls",
		"mdi:phone-ring"
	],
	[
		"devices",
		"Devices",
		"mdi:cellphone"
	],
	[
		"history",
		"History",
		"mdi:history"
	]
], Dt = class extends M {
	static {
		this.properties = {
			hass: { attribute: !1 },
			narrow: { type: Boolean },
			_tab: { state: !0 },
			_editing: { state: !0 },
			_isNew: { state: !0 },
			_definitions: { state: !0 },
			_devices: { state: !0 },
			_users: { state: !0 },
			_error: { state: !0 }
		};
	}
	constructor() {
		super(), this._loaded = !1, this._tab = "calls", this._isNew = !1, this._definitions = [], this._devices = [], this._users = [];
	}
	updated() {
		this.hass && !this._loaded && (this._loaded = !0, this._load());
	}
	async _load() {
		try {
			[this._definitions, this._devices, this._users] = await Promise.all([
				P.listDefinitions(this.hass),
				P.listDevices(this.hass),
				P.listUsers(this.hass)
			]), this._error = void 0;
		} catch (e) {
			this._error = e.message ?? String(e);
		}
	}
	_edit(e) {
		this._editing = e.detail.definition, this._isNew = e.detail.isNew;
	}
	_closeEditor() {
		this._editing = void 0, this._load();
	}
	render() {
		return T`
      <div class="toolbar">
        <ha-menu-button .hass=${this.hass} .narrow=${this.narrow}></ha-menu-button>
        <div class="title">Call Bridge</div>
      </div>
      ${this._editing ? D : T`
            <nav class="tabs">
              ${Et.map(([e, t, n]) => T`
                  <button
                    class="tab ${this._tab === e ? "selected" : ""}"
                    @click=${() => this._tab = e}
                  >
                    <ha-icon icon=${n}></ha-icon>${t}
                  </button>
                `)}
            </nav>
          `}
      <main @cb-changed=${() => this._load()}>
        ${this._error ? T`<div class="card error">${this._error}</div>` : D}
        ${this._renderContent()}
      </main>
    `;
	}
	_renderContent() {
		if (this._editing) return T`<cb-call-editor
        .hass=${this.hass}
        .definition=${this._editing}
        .isNew=${this._isNew}
        .definitions=${this._definitions}
        .devices=${this._devices}
        .users=${this._users}
        @cb-close=${this._closeEditor}
      ></cb-call-editor>`;
		switch (this._tab) {
			case "calls": return T`<cb-calls-view
          .hass=${this.hass}
          .definitions=${this._definitions}
          .devices=${this._devices}
          @cb-edit=${this._edit}
        ></cb-calls-view>`;
			case "devices": return T`<cb-devices-view
          .hass=${this.hass}
          .devices=${this._devices}
          .users=${this._users}
          .definitions=${this._definitions}
        ></cb-devices-view>`;
			case "history": return T`<cb-history-view
          .hass=${this.hass}
          .definitions=${this._definitions}
          .devices=${this._devices}
        ></cb-history-view>`;
		}
	}
	static {
		this.styles = [I, o`
      :host {
        display: block;
        min-height: 100vh;
        background: var(--primary-background-color);
      }

      .toolbar {
        display: flex;
        align-items: center;
        gap: 8px;
        height: var(--header-height, 56px);
        padding: 0 12px;
        background: var(--app-header-background-color, var(--primary-color));
        color: var(--app-header-text-color, var(--text-primary-color, #fff));
      }

      .title {
        font-size: 20px;
      }

      .tabs {
        display: flex;
        gap: 4px;
        padding: 0 16px;
        border-bottom: 1px solid var(--divider-color);
        background: var(--app-header-background-color, var(--primary-color));
      }

      .tab {
        border: none;
        border-radius: 0;
        border-bottom: 2px solid transparent;
        padding: 12px 16px;
        color: var(--app-header-text-color, var(--text-primary-color, #fff));
        opacity: 0.8;
      }

      .tab:hover {
        background: transparent;
        opacity: 1;
      }

      .tab.selected {
        border-bottom-color: var(--app-header-text-color, #fff);
        opacity: 1;
      }

      main {
        max-width: 1000px;
        margin: 0 auto;
        padding: 16px;
      }

      .error {
        margin-bottom: 16px;
        color: var(--error-color);
      }
    `];
	}
};
customElements.define("call-bridge-panel", Dt);
export { Dt as CallBridgePanel };
