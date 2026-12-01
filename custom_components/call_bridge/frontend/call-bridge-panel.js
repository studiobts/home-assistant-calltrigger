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
})(e) : e, { is: l, defineProperty: u, getOwnPropertyDescriptor: d, getOwnPropertyNames: ee, getOwnPropertySymbols: te, getPrototypeOf: ne } = Object, f = globalThis, re = f.trustedTypes, ie = re ? re.emptyScript : "", ae = f.reactiveElementPolyfillSupport, p = (e, t) => e, m = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? ie : null;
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
}, oe = (e, t) => !l(e, t), se = {
	attribute: !0,
	type: String,
	converter: m,
	reflect: !1,
	useDefault: !1,
	hasChanged: oe
};
Symbol.metadata ??= Symbol("metadata"), f.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var h = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = se) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && u(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = d(this.prototype, e) ?? {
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
		return this.elementProperties.get(e) ?? se;
	}
	static _$Ei() {
		if (this.hasOwnProperty(p("elementProperties"))) return;
		let e = ne(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(p("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(p("properties"))) {
			let e = this.properties, t = [...ee(e), ...te(e)];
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
			let i = (n.converter?.toAttribute === void 0 ? m : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? m : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? oe)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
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
h.elementStyles = [], h.shadowRootOptions = { mode: "open" }, h[p("elementProperties")] = /* @__PURE__ */ new Map(), h[p("finalized")] = /* @__PURE__ */ new Map(), ae?.({ ReactiveElement: h }), (f.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var g = globalThis, ce = (e) => e, _ = g.trustedTypes, le = _ ? _.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, ue = "$lit$", v = `lit$${Math.random().toFixed(9).slice(2)}$`, de = "?" + v, fe = `<${de}>`, y = document, b = () => y.createComment(""), x = (e) => e === null || typeof e != "object" && typeof e != "function", S = Array.isArray, pe = (e) => S(e) || typeof e?.[Symbol.iterator] == "function", C = "[ 	\n\f\r]", w = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, me = /-->/g, he = />/g, T = RegExp(`>|${C}(?:([^\\s"'>=/]+)(${C}*=${C}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), ge = /'/g, _e = /"/g, ve = /^(?:script|style|textarea|title)$/i, E = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), D = Symbol.for("lit-noChange"), O = Symbol.for("lit-nothing"), ye = /* @__PURE__ */ new WeakMap(), k = y.createTreeWalker(y, 129);
function be(e, t) {
	if (!S(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return le === void 0 ? t : le.createHTML(t);
}
var xe = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = w;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === w ? c[1] === "!--" ? o = me : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = T) : (ve.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = T) : o = he : o === T ? c[0] === ">" ? (o = i ?? w, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? T : c[3] === "\"" ? _e : ge) : o === _e || o === ge ? o = T : o === me || o === he ? o = w : (o = T, i = void 0);
		let d = o === T && e[t + 1].startsWith("/>") ? " " : "";
		a += o === w ? n + fe : l >= 0 ? (r.push(s), n.slice(0, l) + ue + n.slice(l) + v + d) : n + v + (l === -2 ? t : d);
	}
	return [be(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, A = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = xe(t, n);
		if (this.el = e.createElement(l, r), k.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = k.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(ue)) {
					let t = u[o++], n = i.getAttribute(e).split(v), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Ce : r[1] === "?" ? we : r[1] === "@" ? Te : N
					}), i.removeAttribute(e);
				} else e.startsWith(v) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (ve.test(i.tagName)) {
					let e = i.textContent.split(v), t = e.length - 1;
					if (t > 0) {
						i.textContent = _ ? _.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], b()), k.nextNode(), c.push({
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
function j(e, t, n = e, r) {
	if (t === D) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = x(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = j(e, i._$AS(e, t.values), i, r)), t;
}
var Se = class {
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
		k.currentNode = r;
		let i = k.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new M(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Ee(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = k.nextNode(), a++);
		}
		return k.currentNode = y, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, M = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = O, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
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
		e = j(this, e, t), x(e) ? e === O || e == null || e === "" ? (this._$AH !== O && this._$AR(), this._$AH = O) : e !== this._$AH && e !== D && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? pe(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== O && x(this._$AH) ? this._$AA.nextSibling.data = e : this.T(y.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = A.createElement(be(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new Se(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = ye.get(e.strings);
		return t === void 0 && ye.set(e.strings, t = new A(e)), t;
	}
	k(t) {
		S(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(b()), this.O(b()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = ce(e).nextSibling;
			ce(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, N = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = O, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = O;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = j(this, e, t, 0), a = !x(e) || e !== this._$AH && e !== D, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = j(this, r[n + o], t, o), s === D && (s = this._$AH[o]), a ||= !x(s) || s !== this._$AH[o], s === O ? e = O : e !== O && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === O ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, Ce = class extends N {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === O ? void 0 : e;
	}
}, we = class extends N {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== O);
	}
}, Te = class extends N {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = j(this, e, t, 0) ?? O) === D) return;
		let n = this._$AH, r = e === O && n !== O || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== O && (n === O || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Ee = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		j(this, e);
	}
}, De = g.litHtmlPolyfillSupport;
De?.(A, M), (g.litHtmlVersions ??= []).push("3.3.3");
var Oe = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new M(t.insertBefore(b(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, P = globalThis, F = class extends h {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Oe(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return D;
	}
};
F._$litElement$ = !0, F.finalized = !0, P.litElementHydrateSupport?.({ LitElement: F });
var ke = P.litElementPolyfillSupport;
ke?.({ LitElement: F }), (P.litElementVersions ??= []).push("4.2.2");
// src/api.ts
var I = "call_bridge", L = {
	info: (e) => e.callWS({ type: `${I}/info` }),
	listDefinitions: (e) => e.callWS({ type: `${I}/definitions/list` }),
	saveDefinition: (e, t) => e.callWS({
		type: `${I}/definitions/save`,
		definition: t
	}),
	deleteDefinition: (e, t) => e.callWS({
		type: `${I}/definitions/delete`,
		definition_id: t
	}),
	listDevices: (e) => e.callWS({ type: `${I}/devices/list` }),
	renameDevice: (e, t, n) => e.callWS({
		type: `${I}/devices/update`,
		device_id: t,
		name: n
	}),
	revokeDevice: (e, t) => e.callWS({
		type: `${I}/devices/revoke`,
		device_id: t
	}),
	deleteDevice: (e, t) => e.callWS({
		type: `${I}/devices/delete`,
		device_id: t
	}),
	testCall: (e, t, n) => e.callWS({
		type: `${I}/devices/test_call`,
		device_id: t,
		definition_id: n
	}),
	getSettings: (e) => e.callWS({ type: `${I}/settings/get` }),
	saveSettings: (e, t) => e.callWS({
		type: `${I}/settings/save`,
		settings: t
	}),
	history: (e) => e.callWS({ type: `${I}/history` }),
	listUsers: async (e) => (await e.callWS({ type: "config/auth/list" })).filter((e) => !e.system_generated && e.is_active)
}, R = {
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
}, Ae = [
	["critical", "Critical"],
	["high", "High"],
	["normal", "Normal"]
], je = {
	id: "hangup",
	kind: "hangup",
	label: "Hang up",
	style: "danger",
	visible_in: ["active"]
}, Me = {
	id: "acknowledge",
	kind: "acknowledge",
	label: "I'm on it",
	style: "primary",
	visible_in: ["ringing", "active"]
}, Ne = {
	id: "open",
	kind: "script",
	label: "Open",
	style: "primary",
	sequence: [],
	visible_in: ["ringing", "active"],
	require_biometric: !0,
	close_call_after: !0
}, Pe = (e, t) => {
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
}, Fe = [
	"doorbell",
	"person",
	"gate",
	"delivery",
	"intrusion",
	"sos"
], Ie = ["doorbell", "gate"], Le = (e, t) => {
	let n = R[e], r = Fe.includes(e), i = [
		...Ie.includes(e) ? [Ne] : [],
		...n.priority === "critical" ? [Me] : [],
		je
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
		screens: Pe(r ? "camera" : "text", i),
		actions: i,
		options: {
			preview_on_lock_screen: !0,
			automation_only: !1
		}
	};
}, z = o`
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

  .summary-row {
    display: grid;
    grid-template-columns: 120px 1fr;
    gap: 12px;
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
`, B = (e) => e.map(([e, t]) => ({
	value: e,
	label: t
})), V = (e, t, n, r, i, a = {}) => E`
  <ha-form
    .hass=${e}
    .schema=${t}
    .data=${n}
    .computeLabel=${(e) => r[e.name] ?? e.name}
    .computeHelper=${(e) => a[e.name]}
    @value-changed=${(e) => {
	e.stopPropagation(), i(e.detail.value);
}}
  ></ha-form>
`, H = (e, t, n, r, i = {}) => E`
  <ha-selector
    .hass=${e}
    .selector=${t}
    .value=${n}
    .label=${i.label}
    .helper=${i.helper}
    @value-changed=${(e) => {
	e.stopPropagation(), r(e.detail.value);
}}
  ></ha-selector>
`, U = (e, t, n, r = {}) => E`
  <button class="icon" title=${t} ?disabled=${r.disabled} @click=${n}>
    <ha-icon icon=${e}></ha-icon>
  </button>
`, W = (e, t, n) => e.map((e, r) => r === t ? n : e), G = (e, t) => e.filter((e, n) => n !== t), K = (e, t, n) => {
	let r = Math.min(Math.max(t + n, 0), e.length - 1), i = [...e], [a] = i.splice(t, 1);
	return i.splice(r, 0, a), i;
}, q = (e) => e.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "call", J = (e, t) => {
	let n = new Set(t), r = e;
	for (let t = 2; n.has(r); t++) r = `${e}_${t}`;
	return r;
}, Re = (e) => structuredClone(e), ze = (e) => e ? new Date(e).toLocaleString() : "—", Y = class extends F {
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
		this.styles = [z];
	}
}, X = [
	["script", "Run Home Assistant actions"],
	["acknowledge", "Take over (stop ringing elsewhere)"],
	["hangup", "Hang up"],
	["tel", "Phone call"],
	["url", "Open a link"]
], Be = B([
	["primary", "Primary"],
	["secondary", "Secondary"],
	["danger", "Danger"]
]), Ve = B([["ringing", "Ringing screen"], ["active", "Active call screen"]]), He = {
	label: "Label",
	id: "Id",
	icon: "Icon",
	style: "Style",
	requires_code: "Ask for a code (e.g. alarm PIN)",
	target: "Phone number",
	url: "Link",
	visible_in: "Shown on",
	require_confirm: "Ask for confirmation",
	require_biometric: "Require fingerprint or screen unlock",
	close_call_after: "End the call afterwards",
	device_ids: "Only on these devices (none: all)"
}, Ue = { requires_code: "The code is available to the actions below as {{ code }}." }, We = class extends Y {
	_set(e, t) {
		let n = this.definition.actions;
		this.patch({ actions: W(n, e, {
			...n[e],
			...t
		}) });
	}
	_add(e) {
		let t = this.definition.actions, n = {
			id: J(e, t.map((e) => e.id)),
			kind: e,
			label: X.find(([t]) => t === e)[1],
			visible_in: ["active"],
			...e === "script" ? { sequence: [] } : {}
		};
		this.patch({ actions: [...t, n] });
	}
	_schema(e) {
		let t = e.kind === "script" ? [{
			name: "requires_code",
			selector: { boolean: {} }
		}] : e.kind === "tel" ? [{
			name: "target",
			required: !0,
			selector: { text: { type: "tel" } }
		}] : e.kind === "url" ? [{
			name: "url",
			required: !0,
			selector: { text: { type: "url" } }
		}] : [];
		return [
			{
				name: "label",
				required: !0,
				selector: { text: {} }
			},
			{
				name: "id",
				required: !0,
				selector: { text: {} }
			},
			{
				name: "icon",
				selector: { icon: {} }
			},
			{
				name: "style",
				selector: { select: {
					mode: "dropdown",
					options: Be
				} }
			},
			...t,
			{
				name: "visible_in",
				required: !0,
				selector: { select: {
					multiple: !0,
					mode: "list",
					options: Ve
				} }
			},
			{
				name: "require_confirm",
				selector: { boolean: {} }
			},
			{
				name: "require_biometric",
				selector: { boolean: {} }
			},
			{
				name: "close_call_after",
				selector: { boolean: {} }
			},
			...this.deviceOptions.length ? [{
				name: "device_ids",
				selector: { select: {
					multiple: !0,
					mode: "list",
					options: B(this.deviceOptions)
				} }
			}] : []
		];
	}
	_onForm(e, t, n) {
		this._set(e, {
			label: n.label ?? "",
			id: n.id ?? "",
			icon: n.icon || void 0,
			style: n.style,
			requires_code: t.kind === "script" ? n.requires_code ?? !1 : void 0,
			target: t.kind === "tel" ? n.target : t.kind === "url" ? n.url : void 0,
			visible_in: n.visible_in ?? [],
			require_confirm: n.require_confirm ?? !1,
			require_biometric: n.require_biometric ?? !1,
			close_call_after: n.close_call_after ?? !1,
			device_ids: n.device_ids?.length ? n.device_ids : void 0
		});
	}
	render() {
		let e = this.definition.actions;
		return E`
      <div class="stack">
        <p class="hint">Actions become buttons that you place on the screens in the next step.</p>
        ${e.map((t, n) => E`
            <div class="item">
              <div class="item-head">
                <span class="badge">${X.find(([e]) => e === t.kind)?.[1] ?? t.kind}</span>
                <span>
                  ${U("mdi:arrow-up", "Move up", () => this.patch({ actions: K(e, n, -1) }), { disabled: n === 0 })}
                  ${U("mdi:arrow-down", "Move down", () => this.patch({ actions: K(e, n, 1) }), { disabled: n === e.length - 1 })}
                  ${U("mdi:delete", "Remove", () => this.patch({ actions: G(e, n) }))}
                </span>
              </div>
              ${V(this.hass, this._schema(t), {
			...t,
			url: t.kind === "url" ? t.target : void 0,
			visible_in: t.visible_in ?? ["active"]
		}, He, (e) => this._onForm(n, t, e), Ue)}
              ${t.kind === "script" ? E`
                    <h3>Actions</h3>
                    <p class="hint">They run with the permissions of the Home Assistant user of the phone.</p>
                    ${H(this.hass, { action: {} }, t.sequence ?? [], (e) => this._set(n, { sequence: e ?? [] }))}
                  ` : ""}
            </div>
          `)}
        <div class="row">
          ${X.map(([e, t]) => E`<button @click=${() => this._add(e)}><ha-icon icon="mdi:plus"></ha-icon>${t}</button>`)}
        </div>
      </div>
    `;
	}
};
customElements.define("cb-actions-section", We);
// src/editor/sections/activation-section.ts
var Ge = class extends Y {
	render() {
		let e = this.definition, t = e.options.automation_only ?? !1;
		return E`
      <div class="stack">
        ${V(this.hass, [{
			name: "automation_only",
			selector: { boolean: {} }
		}], { automation_only: t }, { automation_only: "Start this call only from automations" }, (t) => this.patch({ options: {
			...e.options,
			automation_only: t.automation_only ?? !1
		} }), { automation_only: "No triggers here: an automation calls call_bridge.trigger_call when needed." })}

        ${t ? "" : E`
              <h3>Triggers</h3>
              <p class="hint">The call starts when any trigger fires and all the conditions are true.</p>
              ${H(this.hass, { trigger: {} }, e.triggers, (e) => this.patch({ triggers: e ?? [] }))}

              <h3>Conditions</h3>
              <p class="hint">Optional. Checked only for the triggers above.</p>
              ${H(this.hass, { condition: {} }, e.conditions, (e) => this.patch({ conditions: e ?? [] }))}
            `}

        <h3>From an automation</h3>
        <p class="hint">
          The call can always be started from an automation or a script too; the conditions above
          do not apply then.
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
customElements.define("cb-activation-section", Ge);
// src/editor/sections/data-section.ts
var Ke = [
	["snapshot", "Camera snapshot"],
	["template", "Text template"],
	["active_entities", "Active entities"]
], qe = {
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
}, Je = {
	id: "Id",
	entity_id: "Camera",
	template: "Template",
	entity_ids: "Entities",
	state: "Active when the state is"
}, Ye = {
	id: "Screen elements show this data by its id.",
	template: "Variables passed to call_bridge.trigger_call are available, e.g. {{ message }}."
}, Xe = {
	snapshot: [{
		name: "entity_id",
		required: !0,
		selector: { entity: { filter: { domain: "camera" } } }
	}],
	template: [{
		name: "template",
		required: !0,
		selector: { template: {} }
	}],
	active_entities: [{
		name: "entity_ids",
		required: !0,
		selector: { entity: { multiple: !0 } }
	}, {
		name: "state",
		required: !0,
		selector: { text: {} }
	}]
}, Ze = class extends Y {
	_set(e, t) {
		let n = this.definition.data_sources[e];
		this.patch({ data_sources: W(this.definition.data_sources, e, {
			...n,
			...t
		}) });
	}
	_add(e) {
		let t = this.definition.data_sources, n = {
			...qe[e],
			id: J(qe[e].id, t.map((e) => e.id))
		};
		this.patch({ data_sources: [...t, n] });
	}
	render() {
		let e = this.definition.data_sources;
		return E`
      <div class="stack">
        <p class="hint">
          Collected when the call starts. Short texts travel in the push, so the ringing screen
          shows them at once.
        </p>
        ${e.map((t, n) => E`
            <div class="item">
              <div class="item-head">
                <span class="badge">${Ke.find(([e]) => e === t.kind)?.[1]}</span>
                ${U("mdi:delete", "Remove", () => this.patch({ data_sources: G(e, n) }))}
              </div>
              ${V(this.hass, [{
			name: "id",
			required: !0,
			selector: { text: {} }
		}, ...Xe[t.kind]], t, Je, (e) => this._set(n, e), Ye)}
            </div>
          `)}
        <div class="row">
          ${Ke.map(([e, t]) => E`<button @click=${() => this._add(e)}><ha-icon icon="mdi:plus"></ha-icon>${t}</button>`)}
        </div>
      </div>
    `;
	}
};
customElements.define("cb-data-section", Ze);
// src/editor/sections/general-section.ts
var Qe = B(Object.keys(R).map((e) => [e, R[e].label])), $e = {
	name: "Name",
	id: "Id",
	type: "Type",
	priority: "Priority",
	enabled: "Enabled",
	preview_on_lock_screen: "Show the stream preview on the lock screen",
	preview_stream_entity: "Low resolution camera for the preview (optional)"
}, et = {
	id: "Used by call_bridge.trigger_call; it cannot be changed after saving.",
	preview_on_lock_screen: "On Android the stream can start before the answer, muted. iOS shows it only after the answer."
}, tt = class extends Y {
	_onChange(e) {
		let t = this.definition, n = e.name ?? "", r = this.isNew && t.id === q(t.name) && e.id === t.id;
		this.patch({
			name: n,
			id: r ? q(n) : e.id ?? "",
			type: e.type,
			priority: e.priority,
			enabled: e.enabled ?? !1,
			options: {
				...t.options,
				preview_on_lock_screen: e.preview_on_lock_screen ?? !1,
				preview_stream_entity: e.preview_stream_entity || void 0
			}
		});
	}
	render() {
		let e = this.definition, t = [
			{
				name: "name",
				required: !0,
				selector: { text: {} }
			},
			{
				name: "id",
				required: !0,
				disabled: !this.isNew,
				selector: { text: {} }
			},
			{
				name: "type",
				required: !0,
				selector: { select: {
					mode: "dropdown",
					options: Qe
				} }
			},
			{
				name: "priority",
				required: !0,
				selector: { select: {
					mode: "dropdown",
					options: B(Ae)
				} }
			},
			{
				name: "enabled",
				selector: { boolean: {} }
			},
			{
				name: "preview_on_lock_screen",
				selector: { boolean: {} }
			},
			{
				name: "preview_stream_entity",
				selector: { entity: { filter: { domain: "camera" } } }
			}
		], n = {
			name: e.name,
			id: e.id,
			type: e.type,
			priority: e.priority,
			enabled: e.enabled,
			preview_on_lock_screen: e.options.preview_on_lock_screen ?? !0,
			preview_stream_entity: e.options.preview_stream_entity
		};
		return E`${V(this.hass, t, n, $e, (e) => this._onChange(e), et)}`;
	}
};
customElements.define("cb-general-section", tt);
// src/editor/sections/recipients-section.ts
var nt = {
	device_ids: "Devices",
	user_ids: "Users (all their devices)",
	timeout: "Ring timeout",
	cooldown: "Cooldown",
	ringtone: "Ringtone",
	broadcast: "Keep ringing on the other devices after an answer",
	escalation: "If nobody answers, call other recipients",
	escalation_device_ids: "Escalation devices",
	escalation_user_ids: "Escalation users",
	escalation_timeout: "Escalation ring timeout"
}, rt = {
	device_ids: "With no device and no user selected, every paired device rings.",
	cooldown: "New triggers are ignored for this time after a call starts.",
	ringtone: "Empty: the phone's default ringtone."
}, it = class extends Y {
	_onChange(e) {
		let t = this.definition.ring;
		this.patch({
			targets: {
				device_ids: e.device_ids ?? [],
				user_ids: e.user_ids ?? []
			},
			ring: {
				...t,
				timeout: e.timeout,
				cooldown: e.cooldown,
				ringtone: e.ringtone || void 0,
				broadcast: e.broadcast ?? !1,
				escalation: e.escalation ? {
					targets: {
						device_ids: e.escalation_device_ids ?? [],
						user_ids: e.escalation_user_ids ?? []
					},
					timeout: e.escalation_timeout ?? t.timeout
				} : null
			}
		});
	}
	render() {
		let { targets: e, ring: t } = this.definition, n = t.escalation, r = (e) => ({ select: {
			multiple: !0,
			mode: "list",
			options: e.map(([e, t]) => ({
				value: e,
				label: t
			}))
		} }), i = (e, t) => ({ number: {
			min: e,
			max: t,
			step: 1,
			mode: "box",
			unit_of_measurement: "s"
		} }), a = [
			{
				name: "device_ids",
				selector: r(this.deviceOptions)
			},
			{
				name: "user_ids",
				selector: r(this.userOptions)
			},
			{
				name: "timeout",
				required: !0,
				selector: i(5, 600)
			},
			{
				name: "cooldown",
				required: !0,
				selector: i(0, 3600)
			},
			{
				name: "ringtone",
				selector: { text: {} }
			},
			{
				name: "broadcast",
				selector: { boolean: {} }
			},
			{
				name: "escalation",
				selector: { boolean: {} }
			},
			...n ? [
				{
					name: "escalation_device_ids",
					selector: r(this.deviceOptions)
				},
				{
					name: "escalation_user_ids",
					selector: r(this.userOptions)
				},
				{
					name: "escalation_timeout",
					required: !0,
					selector: i(5, 600)
				}
			] : []
		], o = {
			device_ids: e.device_ids,
			user_ids: e.user_ids,
			timeout: t.timeout,
			cooldown: t.cooldown,
			ringtone: t.ringtone,
			broadcast: t.broadcast ?? !1,
			escalation: !!n,
			escalation_device_ids: n?.targets.device_ids ?? [],
			escalation_user_ids: n?.targets.user_ids ?? [],
			escalation_timeout: n?.timeout
		};
		return E`
      ${this.deviceOptions.length ? "" : E`<p class="hint">No phone paired yet: every phone paired later will ring.</p>`}
      ${V(this.hass, a, o, nt, (e) => this._onChange(e), rt)}
    `;
	}
};
customElements.define("cb-recipients-section", it);
// src/editor/sections/screens-section.ts
var at = [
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
], ot = B([
	["title", "Title"],
	["body", "Body"],
	["warning", "Warning"]
]), st = [[
	"ringing",
	"Ringing",
	"Shown while the phone rings, before the answer."
], [
	"active",
	"Active call",
	"Shown after the answer."
]], ct = B([
	["none", "None"],
	["stream", "Live stream (Pro)"],
	["snapshot", "Snapshot"],
	["image", "Image"]
]), lt = {
	type: "Element",
	background: "Background",
	camera_entity: "Camera",
	muted: "Muted",
	source: "Data source",
	image_entity: "Image entity",
	url: "or image URL",
	text: "Static text",
	style: "Style",
	entity_id: "Entity",
	entity_ids: "Entities",
	seconds: "Seconds",
	action_id: "Action",
	span: "Width",
	height: "Height"
}, ut = {
	background: "Shown full screen behind the rows, whole, with a blurred copy filling the free space. In landscape the background takes the whole screen.",
	text: "Used when no data source is chosen.",
	height: "Share of the free space. Empty: fit the content.",
	span: "Share of the row width."
}, dt = class extends Y {
	static {
		this.properties = {
			...Y.properties,
			_screen: { state: !0 }
		};
	}
	constructor() {
		super(), this._screen = "ringing";
	}
	get _current() {
		return this.definition.screens[this._screen] ?? { rows: [] };
	}
	get _rows() {
		return this._current.rows;
	}
	_setScreen(e) {
		this.patch({ screens: {
			...this.definition.screens,
			[this._screen]: e
		} });
	}
	_setRows(e) {
		this._setScreen({
			...this._current,
			rows: e
		});
	}
	_onBackground(e) {
		let { background: t, ...n } = e, { background: r, ...i } = this._current;
		if (t === "none") {
			this._setScreen(i);
			return;
		}
		let a = t === r?.type ? {
			...n,
			type: t
		} : { type: t };
		this._setScreen({
			...i,
			background: a
		});
	}
	_renderBackground() {
		let e = this._current.background, t = e ? this._elementSchema({ type: e.type }, 1).filter((e) => e.name !== "type") : [];
		return E`
      <div class="item">
        ${V(this.hass, [{
			name: "background",
			required: !0,
			selector: { select: {
				mode: "dropdown",
				options: ct
			} }
		}, ...t], {
			...e,
			background: e?.type ?? "none"
		}, lt, (e) => this._onBackground(e), ut)}
      </div>
    `;
	}
	_setRow(e, t) {
		this._setRows(W(this._rows, e, t));
	}
	_sources(e) {
		return B(this.definition.data_sources.filter((t) => e.includes(t.kind)).map((e) => [e.id, e.id]));
	}
	_elementSchema(e, t) {
		let n = (e) => ({
			name: "source",
			selector: { select: {
				mode: "dropdown",
				options: this._sources(e)
			} }
		}), r = {
			stream: [{
				name: "camera_entity",
				required: !0,
				selector: { entity: { filter: { domain: "camera" } } }
			}, {
				name: "muted",
				selector: { boolean: {} }
			}],
			snapshot: [{
				...n(["snapshot"]),
				required: !0
			}],
			image: [{
				name: "image_entity",
				selector: { entity: { filter: { domain: "image" } } }
			}, {
				name: "url",
				selector: { text: { type: "url" } }
			}],
			text: [
				n(["template"]),
				{
					name: "text",
					selector: { text: {} }
				},
				{
					name: "style",
					selector: { select: {
						mode: "dropdown",
						options: ot
					} }
				}
			],
			tts: [n(["template"]), {
				name: "text",
				selector: { text: {} }
			}],
			entity: [{
				name: "entity_id",
				required: !0,
				selector: { entity: {} }
			}],
			entity_list: [n(["active_entities"]), {
				name: "entity_ids",
				selector: { entity: { multiple: !0 } }
			}],
			countdown: [{
				name: "seconds",
				required: !0,
				selector: { number: {
					min: 1,
					max: 3600,
					mode: "box"
				} }
			}],
			button: [{
				name: "action_id",
				required: !0,
				selector: { select: {
					mode: "dropdown",
					options: this.definition.actions.map((e) => ({
						value: e.id,
						label: e.label
					}))
				} }
			}]
		};
		return [
			{
				name: "type",
				required: !0,
				selector: { select: {
					mode: "dropdown",
					options: B(at)
				} }
			},
			...r[e.type] ?? [],
			...t > 1 ? [{
				name: "span",
				selector: { number: {
					min: 1,
					max: 4,
					mode: "box"
				} }
			}] : []
		];
	}
	_onElement(e, t, n, r) {
		let { span: i, ...a } = r, o = a.type === n.element.type ? a : { type: a.type }, s = this._rows[e];
		this._setRow(e, {
			...s,
			columns: W(s.columns, t, {
				element: o,
				...i ? { span: i } : {}
			})
		});
	}
	_renderColumn(e, t, n, r) {
		let i = this._rows[e], a = (t) => this._setRow(e, {
			...i,
			columns: t
		});
		return E`
      <div class="column">
        <div class="item-head">
          <span class="muted">Column ${t + 1}</span>
          <span>
            ${U("mdi:arrow-left", "Move left", () => a(K(i.columns, t, -1)), { disabled: t === 0 })}
            ${U("mdi:arrow-right", "Move right", () => a(K(i.columns, t, 1)), { disabled: t === r - 1 })}
            ${U("mdi:close", "Remove column", () => a(G(i.columns, t)), { disabled: r === 1 })}
          </span>
        </div>
        ${V(this.hass, this._elementSchema(n.element, r), {
			...n.element,
			span: n.span
		}, lt, (r) => this._onElement(e, t, n, r), ut)}
      </div>
    `;
	}
	render() {
		let e = this._rows, t = st.find(([e]) => e === this._screen);
		return E`
      <div class="stack">
        <div class="row">
          ${st.map(([e, t]) => E`<button class=${this._screen === e ? "primary" : ""} @click=${() => this._screen = e}>${t}</button>`)}
        </div>
        <p class="hint">${t[2]} Rows are stacked from top to bottom; each row has 1 to 4 columns.</p>
        ${this._renderBackground()}

        ${e.map((t, n) => E`
            <div class="item">
              <div class="item-head">
                <strong>Row ${n + 1}</strong>
                <span>
                  ${U("mdi:arrow-up", "Move up", () => this._setRows(K(e, n, -1)), { disabled: n === 0 })}
                  ${U("mdi:arrow-down", "Move down", () => this._setRows(K(e, n, 1)), { disabled: n === e.length - 1 })}
                  ${U("mdi:delete", "Remove row", () => this._setRows(G(e, n)))}
                </span>
              </div>
              ${V(this.hass, [{
			name: "height",
			selector: { number: {
				min: 1,
				max: 10,
				mode: "box"
			} }
		}], { height: t.height }, lt, (e) => this._setRow(n, {
			...t,
			height: e.height || void 0
		}), ut)}
              <div class="columns">
                ${t.columns.map((e, r) => this._renderColumn(n, r, e, t.columns.length))}
              </div>
              ${t.columns.length < 4 ? E`<button @click=${() => this._setRow(n, {
			...t,
			columns: [...t.columns, { element: { type: "text" } }]
		})}>
                    <ha-icon icon="mdi:plus"></ha-icon>Add column
                  </button>` : ""}
            </div>
          `)}
        <div class="row">
          <button @click=${() => this._setRows([...e, { columns: [{ element: { type: "text" } }] }])}>
            <ha-icon icon="mdi:plus"></ha-icon>Add row
          </button>
        </div>
      </div>
    `;
	}
	static {
		this.styles = [z, o`
      .columns {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .column {
        flex: 1 1 280px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px;
        border-radius: 8px;
        background: var(--secondary-background-color, #f5f5f5);
      }
    `];
	}
};
customElements.define("cb-screens-section", dt);
// src/editor/sections/summary-section.ts
var ft = class extends Y {
	_recipients() {
		let { device_ids: e, user_ids: t } = this.definition.targets;
		if (!e.length && !t.length) return "every paired device";
		let n = this.devices.filter((t) => e.includes(t.id)).map((e) => e.name), r = this.users.filter((e) => t.includes(e.id)).map((e) => `all devices of ${e.name}`);
		return [...n, ...r].join(", ");
	}
	render() {
		let e = this.definition, t = (t) => e.screens[t]?.rows.length ?? 0;
		return E`
      <div class="stack">
        ${[
			["Call", `${e.name} (${e.id}) · ${R[e.type]?.label ?? e.type} · priority ${e.priority}${e.enabled ? "" : " · disabled"}`],
			["Starts", e.options.automation_only ? "only from automations (call_bridge.trigger_call)" : `${e.triggers.length} trigger(s), ${e.conditions.length} condition(s), or from automations`],
			["Rings", `${this._recipients()} for ${e.ring.timeout} s${e.ring.broadcast ? ", also after an answer" : ""}`],
			["Escalation", e.ring.escalation ? `after ${e.ring.timeout} s, for ${e.ring.escalation.timeout} s` : "none"],
			["Data", e.data_sources.map((e) => e.id).join(", ") || "none"],
			["Buttons", e.actions.map((e) => `${e.label} (${X.find(([t]) => t === e.kind)?.[1] ?? e.kind})`).join(", ") || "none"],
			["Screens", `ringing: ${t("ringing")} row(s), active call: ${t("active")} row(s)`]
		].map(([e, t]) => E`
            <div class="summary-row">
              <span class="muted">${e}</span>
              <span>${t}</span>
            </div>
          `)}
      </div>
    `;
	}
};
customElements.define("cb-summary-section", ft);
// src/editor/validation.ts
var pt = /^[a-z0-9_]+$/, mt = /^\+?[0-9 ()-]{2,20}$/, ht = async (e, t) => e.callWS({
	type: "validate_config",
	...t
}), gt = (e, t) => new Promise((n) => {
	let r, i = !1, a = (e) => {
		i || (i = !0, r?.(), n(e));
	};
	e.connection.subscribeMessage((e) => a(e.error), {
		type: "render_template",
		template: t,
		report_errors: !0,
		timeout: 3
	}).then((e) => i ? e() : r = e).catch((e) => a(e.message ?? String(e)));
}), _t = (e, t, n) => [
	...e.name.trim() ? [] : ["Enter a name."],
	...pt.test(e.id) ? [] : ["The id may only contain lowercase letters, digits and _."],
	...n && t.some((t) => t.id === e.id) ? [`The id "${e.id}" is already used.`] : []
], vt = async (e, t) => {
	if (t.options.automation_only) return [];
	if (!t.triggers.length) return ["Add at least one trigger, or choose \"Start this call only from automations\"."];
	let n = await ht(e, {
		triggers: t.triggers,
		conditions: t.conditions
	});
	return Object.entries(n).filter(([, e]) => !e.valid).map(([e, t]) => `${e === "triggers" ? "Triggers" : "Conditions"}: ${t.error}`);
}, yt = (e) => {
	let { ring: t } = e, n = t.escalation;
	return [
		...(t.timeout ?? 0) >= 5 ? [] : ["The ring timeout must be at least 5 seconds."],
		...t.cooldown === void 0 || t.cooldown < 0 ? ["Set the cooldown (0 for none)."] : [],
		...n && !n.targets.device_ids.length && !n.targets.user_ids.length ? ["Choose the devices or users of the escalation."] : []
	];
}, bt = async (e, t) => {
	let n = [], r = t.data_sources.map((e) => e.id);
	t.data_sources.forEach((e, t) => {
		let i = e.id || `#${t + 1}`;
		pt.test(e.id) || n.push(`Data ${i}: the id may only contain lowercase letters, digits and _.`), r.indexOf(e.id) !== t && n.push(`Data ${i}: the id is used twice.`), e.kind === "snapshot" && !e.entity_id && n.push(`Data ${i}: choose the camera.`), e.kind === "active_entities" && !e.entity_ids.length && n.push(`Data ${i}: choose the entities.`), e.kind === "active_entities" && !e.state && n.push(`Data ${i}: enter the active state.`), e.kind === "template" && !e.template.trim() && n.push(`Data ${i}: enter the template.`);
	});
	let i = t.data_sources.filter((e) => e.kind === "template" && e.template.trim());
	return (await Promise.all(i.map((t) => t.kind === "template" ? gt(e, t.template) : void 0))).forEach((e, t) => {
		e && n.push(`Data ${i[t].id}: ${e}`);
	}), n;
}, xt = async (e, t) => {
	let n = [], r = t.actions.map((e) => e.id);
	for (let [i, a] of t.actions.entries()) {
		let t = a.label || `#${i + 1}`;
		if (a.label.trim() || n.push(`Action #${i + 1}: enter a label.`), pt.test(a.id) || n.push(`Action ${t}: the id may only contain lowercase letters, digits and _.`), r.indexOf(a.id) !== i && n.push(`Action ${t}: the id is used twice.`), a.visible_in?.length || n.push(`Action ${t}: choose the screens where it is shown.`), a.kind === "tel" && !mt.test(a.target ?? "") && n.push(`Action ${t}: enter a valid phone number.`), a.kind === "url" && !/^https?:\/\/\S+$/.test(a.target ?? "") && n.push(`Action ${t}: enter a link starting with http:// or https://.`), a.kind === "script") {
			if (!a.sequence?.length) n.push(`Action ${t}: add at least one Home Assistant action.`);
			else {
				let r = await ht(e, { actions: a.sequence });
				r.actions.valid || n.push(`Action ${t}: ${r.actions.error}`);
			}
		}
	}
	return n;
}, St = (e, t) => {
	let n = (n) => t.data_sources.find((t) => t.id === e.source && t.kind === n);
	switch (e.type) {
		case "stream": return e.camera_entity ? null : "choose the camera of the stream";
		case "snapshot": return n("snapshot") ? null : "choose the snapshot data source";
		case "image": return e.image_entity || e.url ? null : "choose an image entity or enter an image URL";
		case "text":
		case "tts": return n("template") || e.text?.trim() ? null : "choose a data source or enter a text";
		case "entity": return e.entity_id ? null : "choose the entity";
		case "entity_list": return n("active_entities") || e.entity_ids?.length ? null : "choose a data source or the entities";
		case "countdown": return (e.seconds ?? 0) > 0 ? null : "enter the seconds";
		case "button": return t.actions.some((t) => t.id === e.action_id) ? null : "choose an existing action";
		default: return null;
	}
}, Ct = (e) => {
	let t = [];
	for (let [n, r] of [["ringing", "Ringing"], ["active", "Active call"]]) {
		let i = e.screens[n]?.background, a = i ? St(i, e) : null;
		a && t.push(`${r}, background: ${a}.`), (e.screens[n]?.rows ?? []).forEach((n, i) => n.columns.forEach((n, a) => {
			let o = St(n.element, e);
			o && t.push(`${r}, row ${i + 1}, column ${a + 1}: ${o}.`);
		}));
	}
	return t;
}, wt = async (e, t, n, r, i) => {
	switch (e) {
		case "general": return _t(n, r, i);
		case "activation": return vt(t, n);
		case "recipients": return yt(n);
		case "data": return bt(t, n);
		case "actions": return xt(t, n);
		case "screens": return Ct(n);
		case "summary": return [];
	}
}, Z = [
	["general", "Call"],
	["activation", "Activation"],
	["recipients", "Recipients & ring"],
	["data", "Data"],
	["actions", "Actions"],
	["screens", "Screens"],
	["summary", "Summary"]
], Tt = class extends F {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definition: { attribute: !1 },
			definitions: { attribute: !1 },
			devices: { attribute: !1 },
			users: { attribute: !1 },
			isNew: { type: Boolean },
			_draft: { state: !0 },
			_step: { state: !0 },
			_reached: { state: !0 },
			_problems: { state: !0 },
			_dirty: { state: !0 },
			_busy: { state: !0 },
			_error: { state: !0 }
		};
	}
	constructor() {
		super(), this._step = 0, this._reached = 0, this._problems = {}, this._dirty = !1, this._busy = !1;
	}
	willUpdate(e) {
		e.has("definition") && e.get("definition") !== this.definition && (this._draft = this.definition, this._dirty = !1, this._step = 0, this._reached = this.isNew ? 0 : Z.length - 1, this._problems = {});
	}
	_onChange(e) {
		this._draft = e.detail, this._dirty = !0, this._error = void 0;
		let t = Z[this._step][0];
		this._problems[t] && (this._problems = {
			...this._problems,
			[t]: void 0
		});
	}
	async _check(e) {
		let t = Z[e][0], n = await wt(t, this.hass, this._draft, this.definitions, this.isNew);
		return this._problems = {
			...this._problems,
			[t]: n.length ? n : void 0
		}, n;
	}
	async _run(e) {
		this._busy = !0;
		try {
			await e();
		} catch (e) {
			this._error = e.message ?? String(e);
		} finally {
			this._busy = !1;
		}
	}
	_next() {
		return this._run(async () => {
			(await this._check(this._step)).length || (this._step += 1, this._reached = Math.max(this._reached, this._step));
		});
	}
	_goTo(e) {
		e <= this._reached && (this._step = e);
	}
	_save() {
		return this._run(async () => {
			for (let e = 0; e < Z.length; e++) if ((await this._check(e)).length) {
				this._step = e;
				return;
			}
			await L.saveDefinition(this.hass, this._draft), this._close();
		});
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
		let e = R[this._draft.type], [t] = Z[this._step], n = this._problems[t], r = this._step === Z.length - 1;
		return E`
      <div class="stack" @cb-definition-changed=${this._onChange}>
        <div class="spread header">
          <div class="title">
            <ha-icon icon=${e?.icon ?? "mdi:phone-ring"}></ha-icon>
            <h2>${this.isNew ? "New call" : this._draft.name}</h2>
          </div>
          <div class="row">
            <button @click=${this._cancel}>Cancel</button>
            ${this.isNew ? "" : E`<button class="primary" ?disabled=${this._busy} @click=${this._save}>Save</button>`}
          </div>
        </div>

        <ol class="steps">
          ${Z.map(([e, t], n) => E`
              <li>
                <button
                  class="step ${n === this._step ? "current" : ""} ${this._problems[e] ? "invalid" : ""}"
                  ?disabled=${n > this._reached}
                  @click=${() => this._goTo(n)}
                >
                  <span class="number">${n + 1}</span>${t}
                </button>
              </li>
            `)}
        </ol>

        ${this._error ? E`<div class="card error">${this._error}</div>` : ""}
        ${n ? E`<div class="card problems">
              <strong>Fix these before going on:</strong>
              <ul>
                ${n.map((e) => E`<li>${e}</li>`)}
              </ul>
            </div>` : ""}

        <div class="card">${this._renderStep(t)}</div>

        <div class="spread">
          <button ?disabled=${this._step === 0} @click=${() => --this._step}>
            <ha-icon icon="mdi:arrow-left"></ha-icon>Back
          </button>
          ${r ? E`<button class="primary" ?disabled=${this._busy} @click=${this._save}>Save</button>` : E`<button class="primary" ?disabled=${this._busy} @click=${this._next}>
                Next<ha-icon icon="mdi:arrow-right"></ha-icon>
              </button>`}
        </div>
      </div>
    `;
	}
	_renderStep(e) {
		let t = this._draft;
		switch (e) {
			case "general": return E`<cb-general-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users} .isNew=${this.isNew}></cb-general-section>`;
			case "activation": return E`<cb-activation-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users}></cb-activation-section>`;
			case "recipients": return E`<cb-recipients-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users}></cb-recipients-section>`;
			case "data": return E`<cb-data-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users}></cb-data-section>`;
			case "actions": return E`<cb-actions-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users}></cb-actions-section>`;
			case "screens": return E`<cb-screens-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users}></cb-screens-section>`;
			case "summary": return E`<cb-summary-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users}></cb-summary-section>`;
		}
	}
	static {
		this.styles = [z, o`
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

      .steps {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .step {
        border-radius: 16px;
      }

      .step .number {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--divider-color);
        font-size: 12px;
      }

      .step.current {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }

      .step.current .number {
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }

      .step.invalid {
        border-color: var(--error-color);
        color: var(--error-color);
      }

      .error {
        color: var(--error-color);
      }

      .problems {
        border-color: var(--error-color);
      }

      .problems ul {
        margin: 8px 0 0;
        padding-left: 20px;
      }
    `];
	}
};
customElements.define("cb-call-editor", Tt);
// src/ha-fixes.ts
var Et = async () => {
	(await customElements.whenDefined("ha-automation-trigger-editor")).elementStyles.push(o`
      .card-content.card {
        padding: 16px;
      }
    `);
}, Dt = () => {
	Et();
}, Q = (e) => {
	e.dispatchEvent(new CustomEvent("cb-changed", {
		bubbles: !0,
		composed: !0
	}));
}, $ = (e) => {
	alert(e.message ?? String(e));
}, Ot = class extends F {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definitions: { attribute: !1 },
			devices: { attribute: !1 },
			_picking: { state: !0 },
			_testing: { state: !0 },
			_testDevice: { state: !0 }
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
		let t = J(q(R[e].label), this._ids());
		this._edit(Le(e, t), !0);
	}
	_duplicate(e) {
		let t = Re(e);
		t.id = J(`${e.id}_copy`, this._ids()), t.name = `${e.name} (copy)`, this._edit(t, !0);
	}
	async _toggle(e) {
		try {
			await L.saveDefinition(this.hass, {
				...e,
				enabled: !e.enabled
			}), Q(this);
		} catch (e) {
			$(e);
		}
	}
	async _delete(e) {
		if (confirm(`Delete the call "${e.name}"?`)) try {
			await L.deleteDefinition(this.hass, e.id), Q(this);
		} catch (e) {
			$(e);
		}
	}
	async _test(e, t) {
		try {
			await L.testCall(this.hass, t, e.id), this._testing = void 0;
		} catch (e) {
			$(e);
		}
	}
	_renderTest(e, t) {
		return E`
      <div class="test">
        ${V(this.hass, [{
			name: "device_id",
			required: !0,
			selector: { select: {
				mode: "dropdown",
				options: t.map((e) => ({
					value: e.id,
					label: e.name
				}))
			} }
		}], { device_id: this._testDevice }, { device_id: "Ring this device" }, (e) => this._testDevice = e.device_id)}
        <div class="row">
          <button @click=${() => this._testing = void 0}>Cancel</button>
          <button class="primary" ?disabled=${!this._testDevice} @click=${() => this._test(e, this._testDevice)}>
            <ha-icon icon="mdi:phone-ring"></ha-icon>Ring
          </button>
        </div>
      </div>
    `;
	}
	render() {
		let e = this.devices.filter((e) => !e.revoked);
		return E`
      <div class="stack">
        <div class="spread">
          <h2>Calls</h2>
          <button class="primary" @click=${() => this._picking = !this._picking}>
            <ha-icon icon="mdi:plus"></ha-icon>New call
          </button>
        </div>

        ${this._picking ? E`
              <div class="card stack">
                <h3>Choose a type</h3>
                <p class="hint">The type fills in a starting configuration; everything stays editable.</p>
                <div class="types">
                  ${Object.keys(R).map((e) => E`
                      <button class="type" @click=${() => this._create(e)}>
                        <ha-icon icon=${R[e].icon}></ha-icon>
                        ${R[e].label}
                      </button>
                    `)}
                </div>
              </div>
            ` : O}

        ${this.definitions.length === 0 ? E`<div class="card muted">No calls yet. Create the first one with "New call".</div>` : this.definitions.map((t) => E`
                <div class="card call ${t.enabled ? "" : "disabled"}">
                  <ha-icon class="type-icon" icon=${R[t.type]?.icon ?? "mdi:phone-ring"}></ha-icon>
                  <div class="info">
                    <div class="name">${t.name}</div>
                    <div class="muted">
                      ${R[t.type]?.label ?? t.type} ·
                      ${t.triggers.length} trigger(s) ·
                      <code>${t.id}</code>
                    </div>
                  </div>
                  <div class="tools">
                  <span class="badge ${t.priority === "critical" ? "warn" : ""}">
                    ${t.priority}
                  </span>
                  ${e.length ? U("mdi:phone-outgoing", "Test call", () => {
			this._testing = this._testing === t.id ? void 0 : t.id, this._testDevice = e[0].id;
		}) : O}
                  ${U(t.enabled ? "mdi:toggle-switch" : "mdi:toggle-switch-off-outline", t.enabled ? "Disable" : "Enable", () => void this._toggle(t))}
                  ${U("mdi:pencil", "Edit", () => this._edit(Re(t), !1))}
                  ${U("mdi:content-copy", "Duplicate", () => this._duplicate(t))}
                  ${U("mdi:delete", "Delete", () => void this._delete(t))}
                  </div>
                  ${this._testing === t.id ? this._renderTest(t, e) : O}
                </div>
              `)}
      </div>
    `;
	}
	static {
		this.styles = [z, o`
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

      .test {
        flex-basis: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
    `];
	}
};
customElements.define("cb-calls-view", Ot);
// src/views/devices-view.ts
var kt = class extends F {
	static {
		this.properties = {
			hass: { attribute: !1 },
			devices: { attribute: !1 },
			users: { attribute: !1 },
			definitions: { attribute: !1 },
			_renaming: { state: !0 },
			_name: { state: !0 }
		};
	}
	async _run(e) {
		try {
			await e(), Q(this);
		} catch (e) {
			$(e);
		}
	}
	_saveName(e) {
		let t = this._name?.trim();
		this._renaming = void 0, t && t !== e.name && this._run(() => L.renameDevice(this.hass, e.id, t));
	}
	_renderRename(e) {
		return E`
      <div class="rename">
        ${V(this.hass, [{
			name: "name",
			required: !0,
			selector: { text: {} }
		}], { name: this._name }, { name: "Device name" }, (e) => this._name = e.name)}
        <div class="row">
          <button @click=${() => this._renaming = void 0}>Cancel</button>
          <button class="primary" ?disabled=${!this._name?.trim()} @click=${() => this._saveName(e)}>Save</button>
        </div>
      </div>
    `;
	}
	_revoke(e) {
		confirm(`Revoke "${e.name}"? It will stop receiving calls.`) && this._run(() => L.revokeDevice(this.hass, e.id));
	}
	_delete(e) {
		confirm(`Delete "${e.name}"? The phone must be paired again to receive calls.`) && this._run(() => L.deleteDevice(this.hass, e.id));
	}
	_userName(e) {
		return this.users.find((t) => t.id === e)?.name ?? e;
	}
	render() {
		return E`
      <div class="stack">
        <h2>Devices</h2>
        <p class="hint">
          Phones appear here after logging in to this Home Assistant from the Call Bridge app.
        </p>
        ${this.devices.length === 0 ? E`<div class="card muted">No devices paired yet.</div>` : this.devices.map((e) => E`
                <div class="card device ${e.revoked ? "revoked" : ""}">
                  <ha-icon icon=${e.platform === "ios" ? "mdi:apple-ios" : "mdi:android"}></ha-icon>
                  <div class="info">
                    <div class="name">
                      ${e.name}
                      ${e.revoked ? E`<span class="badge warn">revoked</span>` : O}
                      ${!e.revoked && !e.push_ready ? E`<span class="badge warn" title="This phone cannot ring">no push</span>` : O}
                      <span class="badge ${e.plan === "pro" ? "on" : ""}">${e.plan}</span>
                    </div>
                    <div class="muted">
                      ${this._userName(e.user_id)} · app ${e.app_version} · last seen
                      ${ze(e.last_seen)}
                    </div>
                  </div>
                  <div class="tools">
                  ${U("mdi:pencil", "Rename", () => {
			this._renaming = e.id, this._name = e.name;
		})}
                  ${e.revoked ? O : U("mdi:cancel", "Revoke", () => this._revoke(e))}
                  ${U("mdi:delete", "Delete", () => this._delete(e))}
                  </div>
                  ${this._renaming === e.id ? this._renderRename(e) : O}
                </div>
              `)}
      </div>
    `;
	}
	static {
		this.styles = [z, o`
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

      .rename {
        flex-basis: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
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
customElements.define("cb-devices-view", kt);
// src/views/history-view.ts
var At = {
	ringing: "mdi:phone-ring",
	answered: "mdi:phone-in-talk",
	ended: "mdi:phone-hangup",
	declined: "mdi:phone-remove",
	missed: "mdi:phone-missed",
	cancelled: "mdi:phone-cancel"
}, jt = class extends F {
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
			this._calls = await L.history(this.hass);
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
		return E`
      <div class="stack">
        <div class="spread">
          <h2>History</h2>
          ${U("mdi:refresh", "Refresh", () => void this._load())}
        </div>
        <p class="hint">Recent calls since the last Home Assistant restart.</p>
        ${this._calls.length === 0 ? E`<div class="card muted">No calls yet.</div>` : E`
              <div class="card list">
                ${this._calls.map((e) => E`
                    <div class="entry">
                      <ha-icon icon=${At[e.state] ?? "mdi:phone"}></ha-icon>
                      <div class="info">
                        <div>${this._definitionName(e.definition_id)}</div>
                        <div class="muted">
                          ${ze(e.started_at)} · ${e.state} · answered by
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
		this.styles = [z, o`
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
customElements.define("cb-history-view", jt);
// src/views/settings-view.ts
var Mt = 18555, Nt = { number: {
	min: 0,
	max: 6e4,
	step: 100,
	mode: "box",
	unit_of_measurement: "ms"
} }, Pt = {
	hls_buffer_ms: "Buffer before playing",
	hls_live_offset_ms: "Distance from live"
}, Ft = {
	hls_buffer_ms: "Video the HLS player collects before showing it. Empty: the player default (2500 ms). Lower starts sooner, but may stutter on mobile networks.",
	hls_live_offset_ms: "How far behind real time the HLS player stays. Empty: the value of the stream."
}, It = {
	enabled: "WebRTC through an open port",
	host: "Public address",
	port: "External TCP port"
}, Lt = {
	enabled: "Lets phones away from home use WebRTC (lowest delay) by reaching the go2rtc of Home Assistant directly. Requires forwarding a TCP port of the router to port 18555 of Home Assistant.",
	host: "Empty: the address the phone uses to reach Home Assistant.",
	port: `The port open on the router (default ${Mt}; it may differ with a destination NAT).`
}, Rt = (e) => typeof e == "number" ? e : null, zt = class extends F {
	static {
		this.properties = {
			hass: { attribute: !1 },
			_settings: { state: !0 },
			_saved: { state: !0 },
			_saving: { state: !0 }
		};
	}
	connectedCallback() {
		super.connectedCallback(), this._load();
	}
	async _load() {
		try {
			this._settings = await L.getSettings(this.hass), this._saved = JSON.stringify(this._settings);
		} catch (e) {
			$(e);
		}
	}
	async _save() {
		this._saving = !0;
		try {
			this._settings = await L.saveSettings(this.hass, this._settings), this._saved = JSON.stringify(this._settings);
		} catch (e) {
			$(e);
		} finally {
			this._saving = !1;
		}
	}
	_onHls(e) {
		let t = this._settings.stream;
		this._settings = { stream: {
			...t,
			hls_buffer_ms: Rt(e.hls_buffer_ms),
			hls_live_offset_ms: Rt(e.hls_live_offset_ms)
		} };
	}
	_onPort(e) {
		let t = this._settings.stream;
		this._settings = { stream: {
			...t,
			webrtc_port: {
				enabled: !!e.enabled,
				host: (e.host ?? "").trim(),
				port: typeof e.port == "number" ? e.port : Mt
			}
		} };
	}
	render() {
		let e = this._settings;
		if (!e) return O;
		let { stream: t } = e, n = t.webrtc_port;
		return E`
      <div class="stack">
        <h2>Settings</h2>
        <p class="hint">Valid for every phone, which receives them with its configuration.</p>

        <div class="card stack">
          <h3>HLS stream</h3>
          <p class="hint">
            Used when WebRTC is not available, typically away from home. WebRTC, used at home, has no start buffer:
            these values do not slow it down.
          </p>
          ${V(this.hass, [{
			name: "hls_buffer_ms",
			selector: Nt
		}, {
			name: "hls_live_offset_ms",
			selector: Nt
		}], {
			hls_buffer_ms: t.hls_buffer_ms ?? void 0,
			hls_live_offset_ms: t.hls_live_offset_ms ?? void 0
		}, Pt, (e) => this._onHls(e), Ft)}
        </div>

        <div class="card stack">
          <h3>WebRTC away from home</h3>
          <p class="hint">
            Optional. Opening a port of the router exposes the WebRTC server of Home Assistant to the internet (the video
            is encrypted and a session starts only through an authenticated Home Assistant connection). Without it, away
            from home the phones use HLS, with a few seconds of delay.
          </p>
          ${V(this.hass, [
			{
				name: "enabled",
				selector: { boolean: {} }
			},
			{
				name: "host",
				selector: { text: {} },
				disabled: !n.enabled
			},
			{
				name: "port",
				required: !0,
				selector: { number: {
					min: 1,
					max: 65535,
					mode: "box"
				} },
				disabled: !n.enabled
			}
		], n, It, (e) => this._onPort(e), Lt)}
        </div>

        <div class="row end">
          <button
            class="primary"
            ?disabled=${this._saving || JSON.stringify(e) === this._saved}
            @click=${() => void this._save()}
          >
            Save
          </button>
        </div>
      </div>
    `;
	}
	static {
		this.styles = [z, o`
      .end {
        justify-content: flex-end;
      }
    `];
	}
};
// src/call-bridge-panel.ts
customElements.define("cb-settings-view", zt), Dt();
var Bt = [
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
	],
	[
		"settings",
		"Settings",
		"mdi:cog"
	]
], Vt = class extends F {
	static {
		this.properties = {
			hass: { attribute: !1 },
			narrow: { type: Boolean },
			panel: { attribute: !1 },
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
		this.hass && !this._loaded && (this._loaded = !0, this.hass.loadFragmentTranslation("config"), this._load());
	}
	async _load() {
		try {
			[this._definitions, this._devices, this._users] = await Promise.all([
				L.listDefinitions(this.hass),
				L.listDevices(this.hass),
				L.listUsers(this.hass)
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
		return E`
      <div class="toolbar">
        <ha-menu-button .hass=${this.hass} .narrow=${this.narrow}></ha-menu-button>
        <div class="title">
          Call Bridge${this.panel?.config.version ? E`<span class="version">v${this.panel.config.version}</span>` : O}
        </div>
      </div>
      ${this._editing ? O : E`
            <nav class="tabs">
              ${Bt.map(([e, t, n]) => E`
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
        ${this._error ? E`<div class="card error">${this._error}</div>` : O}
        ${this._renderContent()}
      </main>
    `;
	}
	_renderContent() {
		if (this._editing) return E`<cb-call-editor
        .hass=${this.hass}
        .definition=${this._editing}
        .isNew=${this._isNew}
        .definitions=${this._definitions}
        .devices=${this._devices}
        .users=${this._users}
        @cb-close=${this._closeEditor}
      ></cb-call-editor>`;
		switch (this._tab) {
			case "calls": return E`<cb-calls-view
          .hass=${this.hass}
          .definitions=${this._definitions}
          .devices=${this._devices}
          @cb-edit=${this._edit}
        ></cb-calls-view>`;
			case "devices": return E`<cb-devices-view
          .hass=${this.hass}
          .devices=${this._devices}
          .users=${this._users}
          .definitions=${this._definitions}
        ></cb-devices-view>`;
			case "history": return E`<cb-history-view
          .hass=${this.hass}
          .definitions=${this._definitions}
          .devices=${this._devices}
        ></cb-history-view>`;
			case "settings": return E`<cb-settings-view .hass=${this.hass}></cb-settings-view>`;
		}
	}
	static {
		this.styles = [z, o`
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
        display: flex;
        align-items: baseline;
        gap: 8px;
        font-size: 20px;
      }

      .version {
        font-size: 12px;
        opacity: 0.7;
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
customElements.define("call-bridge-panel", Vt);
export { Vt as CallBridgePanel };
