package miner

import (
	"math"
	"strconv"
	"strings"
	"testing"
)

// Types of the golden vectors in z_vectors_test.gno (generated from
// web/miner/economy.js by tools/miner-vectors.mjs).

type vNoiseCase struct {
	d    float64
	salt int
	v    float64
}

type vDay struct {
	d, reward, nextHalving float64
	gen                    int
	vi, demand             float64
	net                    []float64 // netHash for seasons 1..3
	rp                     []float64 // realPrice(vPriceT...) for seasons 1 and 2
}

type vEventCal struct {
	season int
	keys   string // event key of days 0..30 (at d+0.4), "" for none
}

type vBadge struct {
	v    float64
	name string
}

type vAct struct {
	at      int64
	op      string
	a, b, c int
	f       float64
	ids     []int
	s       string
}

type vRec struct {
	err                                   string
	ret                                   float64
	nums                                  []float64
	extra                                 string
	wallet, pool, mined, value, spentElec float64
	last, lastClaim, seasonStart, born    int64
	room, watch, nextID, season           int
	rigs, cards, offers, history          string
}

type vScenario struct {
	name                  string
	t0, seasonStart, born int64
	season                int
	wallet, value         float64
	acts                  []vAct
	recs                  []vRec
}

// ---------- tolerance ----------

// cmp compares numbers: relative 1e-9, absolute 1e-6 near zero. It counts
// how many matched bit for bit and the largest relative difference seen.
// (Package variables are immutable after init in Gno, so the counters live
// here.)
type cmp struct {
	n, exact int
	maxRel   float64
}

func (c *cmp) near(a, b float64) bool {
	c.n++
	if a == b {
		c.exact++
		return true
	}
	d := math.Abs(a - b)
	m := math.Max(math.Abs(a), math.Abs(b))
	if m > 0 && d/m > c.maxRel {
		c.maxRel = d / m
	}
	return d <= 1e-9*m || d <= 1e-6
}

func (c *cmp) log(t *testing.T, what string) {
	t.Logf("%s: numbers compared %d, bit-exact %d, max relative difference %g", what, c.n, c.exact, c.maxRel)
}

func boolNum(b bool) float64 {
	if b {
		return 1
	}
	return 0
}

// ---------- canonical strings (same as the generator) ----------

func rigsStr(st *State) string {
	rows := []string{}
	for _, rig := range st.Rigs {
		xs := []string{}
		for _, id := range rig {
			xs = append(xs, strconv.Itoa(id))
		}
		rows = append(rows, strings.Join(xs, ","))
	}
	return strings.Join(rows, "|")
}

func cardsStr(st *State) string {
	xs := []string{}
	for _, id := range st.CardIDs() {
		c := st.Cards[id]
		s := strconv.Itoa(id) + ":" + strconv.Itoa(c.T) + ":" + strconv.Itoa(c.OC)
		if c.RGB {
			s += ":r"
		}
		xs = append(xs, s)
	}
	return strings.Join(xs, " ")
}

func histStr(st *State) string {
	xs := []string{}
	for _, h := range st.History {
		xs = append(xs, strconv.Itoa(h.Season)+":"+JSNum(h.Value)+":"+JSNum(h.Mined)+":"+h.Badge+":"+strconv.Itoa(h.Room)+":"+h.Event)
	}
	return strings.Join(xs, ";")
}

func intsStr(a []int) string {
	xs := []string{}
	for _, x := range a {
		xs = append(xs, strconv.Itoa(x))
	}
	return strings.Join(xs, ",")
}

// sameJSON compares two JSON texts: numbers within tolerance, everything
// else byte for byte.
func (c *cmp) sameJSON(a, b string) bool {
	i, j := 0, 0
	isNum := func(c byte) bool {
		return (c >= '0' && c <= '9') || c == '-' || c == '.' || c == 'e' || c == 'E' || c == '+'
	}
	for i < len(a) && j < len(b) {
		if (a[i] >= '0' && a[i] <= '9' || a[i] == '-') && (b[j] >= '0' && b[j] <= '9' || b[j] == '-') {
			i0, j0 := i, j
			for i < len(a) && isNum(a[i]) {
				i++
			}
			for j < len(b) && isNum(b[j]) {
				j++
			}
			x, err1 := strconv.ParseFloat(a[i0:i], 64)
			y, err2 := strconv.ParseFloat(b[j0:j], 64)
			if err1 != nil || err2 != nil || !c.near(x, y) {
				return false
			}
			continue
		}
		if a[i] != b[j] {
			return false
		}
		i++
		j++
	}
	return i == len(a) && j == len(b)
}

// ---------- replay ----------

type result struct {
	ret   float64
	nums  []float64
	extra string
}

func apply(st *State, a vAct) (*State, result, error) {
	var r result
	var err error
	switch a.op {
	case "b":
		var id int
		id, err = st.BuyCard(a.a, a.at, a.b != 0)
		r.ret = float64(id)
	case "o":
		var id int
		id, err = st.BuyOffer(a.a, a.at)
		r.ret = float64(id)
	case "s":
		r.ret, err = st.SellCard(a.a, a.at)
	case "c":
		r.ret, err = st.Overclock(a.a, a.at)
	case "C":
		var x OCResult
		x, err = st.OCMany(a.ids, a.at)
		r.ret = x.Cost
		r.nums = []float64{float64(x.N), x.Cost, x.Gain, float64(x.All)}
		r.extra = intsStr(x.IDs)
	case "w":
		var p RigPlan
		p, err = st.RigSwap(a.a, a.b, a.at, a.c != 0)
		r.ret = p.Net
		r.nums = []float64{float64(p.Buys), float64(p.Keep), p.Refund, p.Price, p.Cost, p.Net, float64(p.LostOC)}
		r.extra = intsStr(p.IDs) + "/" + intsStr(p.Sell)
	case "r":
		r.ret, err = st.BuyRig(a.at)
	case "m":
		r.ret, err = st.MoveRoom(a.at)
	case "u":
		r.ret, err = st.UpgradeWatch(a.at)
	case "K":
		r.ret = st.Claim(a.at)
	case "T":
		r.ret = st.Settle(a.at)
	case "N":
		st = st.NewSeason(a.at, a.s)
	case "S":
		switch a.s {
		case "wallet":
			st.Wallet = a.f
		case "pool":
			st.Pool = a.f
		case "mined":
			st.Mined = a.f
		case "value":
			st.Value = a.f
		case "spentElec":
			st.SpentElec = a.f
		default:
			panic("unknown field " + a.s)
		}
	case "J":
		r.extra = st.JSON()
	case "O":
		os := st.Offers(a.at)
		r.ret = float64(len(os))
		for _, o := range os {
			r.nums = append(r.nums, float64(o.T), o.Price, boolNum(o.Early), o.Off, boolNum(o.RGB), float64(o.Day))
		}
	case "R":
		x := st.Rates(a.f)
		r.ret = x.Net
		r.nums = []float64{x.Hash, x.Watts, x.Gross, x.Elec, x.PerMH, x.R, x.N, x.Boost, float64(len(x.On)), st.ElecPrice(a.f)}
		r.extra = intsStr(x.On)
	case "P":
		day := st.DayOf(a.at)
		for t := 1; t <= 16; t++ {
			if Released(t, day) {
				r.nums = append(r.nums, st.CardPrice(t, a.at))
			} else {
				r.nums = append(r.nums, -1)
			}
		}
		for t := 1; t <= 16; t++ {
			if Released(t, day) && RGBOk(t) {
				r.nums = append(r.nums, st.EditionPrice(t, a.at, true))
			} else {
				r.nums = append(r.nums, -1)
			}
		}
		opt := func(p float64, ok bool) float64 {
			if !ok {
				return -1
			}
			return p
		}
		r.nums = append(r.nums, opt(st.RigPrice(a.at)), opt(st.RoomPrice(a.at)), opt(st.WatchPrice(a.at)))
		for _, id := range st.Installed() {
			c := *st.Cards[id]
			r.nums = append(r.nums, st.SellValue(c, a.at), opt(st.OCPrice(c, a.at)))
		}
		r.nums = append(r.nums, st.Boost(day), boolNum(st.Stopped(a.at)), boolNum(st.SeasonOver(a.at)))
	default:
		panic("unknown op " + a.op)
	}
	return st, r, err
}

func (c *cmp) checkRec(t *testing.T, where string, st *State, a vAct, got result, err error, w vRec) {
	t.Helper()
	gerr := ""
	if err != nil {
		gerr = err.Error()
	}
	if gerr != w.err {
		t.Errorf("%s: error %q want %q", where, gerr, w.err)
	}
	if w.err == "" {
		if !c.near(got.ret, w.ret) {
			t.Errorf("%s: ret %v want %v", where, got.ret, w.ret)
		}
		if len(got.nums) != len(w.nums) {
			t.Errorf("%s: %d nums want %d", where, len(got.nums), len(w.nums))
		} else {
			for i := range w.nums {
				if !c.near(got.nums[i], w.nums[i]) {
					t.Errorf("%s: nums[%d] %v want %v", where, i, got.nums[i], w.nums[i])
				}
			}
		}
		if a.op == "J" {
			if !c.sameJSON(got.extra, w.extra) {
				t.Errorf("%s: json\n got %s\nwant %s", where, got.extra, w.extra)
			}
		} else if got.extra != w.extra {
			t.Errorf("%s: extra %q want %q", where, got.extra, w.extra)
		}
	}
	type fpair struct {
		name      string
		got, want float64
	}
	for _, p := range []fpair{
		{"wallet", st.Wallet, w.wallet},
		{"pool", st.Pool, w.pool},
		{"mined", st.Mined, w.mined},
		{"value", st.Value, w.value},
		{"spentElec", st.SpentElec, w.spentElec},
	} {
		if !c.near(p.got, p.want) {
			t.Errorf("%s: %s %v want %v", where, p.name, p.got, p.want)
		}
	}
	if st.Last != w.last || st.LastClaim != w.lastClaim || st.SeasonStart != w.seasonStart || st.Born != w.born {
		t.Errorf("%s: times %d %d %d %d want %d %d %d %d", where, st.Last, st.LastClaim, st.SeasonStart, st.Born,
			w.last, w.lastClaim, w.seasonStart, w.born)
	}
	if st.Room != w.room || st.Watch != w.watch || st.NextID != w.nextID || st.Season != w.season {
		t.Errorf("%s: room/watch/nextId/season %d %d %d %d want %d %d %d %d", where, st.Room, st.Watch, st.NextID, st.Season,
			w.room, w.watch, w.nextID, w.season)
	}
	if s := rigsStr(st); s != w.rigs {
		t.Errorf("%s: rigs\n got %s\nwant %s", where, s, w.rigs)
	}
	if s := cardsStr(st); s != w.cards {
		t.Errorf("%s: cards\n got %s\nwant %s", where, s, w.cards)
	}
	if s := strings.Join(st.OffersBought, ","); s != w.offers {
		t.Errorf("%s: offersBought %q want %q", where, s, w.offers)
	}
	if s := histStr(st); s != w.history {
		t.Errorf("%s: history %q want %q", where, s, w.history)
	}
}

// ---------- tests ----------

func TestNoise(t *testing.T) {
	for _, c := range vNoise {
		if got := Noise(c.d, c.salt); got != c.v {
			t.Errorf("noise(%v, %d) = %v want %v", c.d, c.salt, got, c.v)
		}
	}
}

func TestModels(t *testing.T) {
	if len(Models) != len(vModels) {
		t.Fatalf("%d models want %d", len(Models), len(vModels))
	}
	for i, w := range vModels {
		if Models[i] != w {
			t.Errorf("model %d: %+v want %+v", i+1, Models[i], w)
		}
	}
}

func TestDays(t *testing.T) {
	c := &cmp{}
	defer c.log(t, "TestDays")
	for _, w := range vDays {
		d := w.d
		if !c.near(Reward(d), w.reward) || !c.near(NextHalving(d), w.nextHalving) || CurrentGen(d) != w.gen {
			t.Errorf("day %v: reward/nextHalving/gen %v %v %d want %v %v %d", d, Reward(d), NextHalving(d), CurrentGen(d), w.reward, w.nextHalving, w.gen)
		}
		if !c.near(ValueIndex(d), w.vi) {
			t.Errorf("day %v: valueIndex %v want %v", d, ValueIndex(d), w.vi)
		}
		if !c.near(Demand(d), w.demand) {
			t.Errorf("day %v: demand %v want %v", d, Demand(d), w.demand)
		}
		for s := 1; s <= 3; s++ {
			if got := NetHash(d, s); !c.near(got, w.net[s-1]) {
				t.Errorf("day %v season %d: netHash %v want %v", d, s, got, w.net[s-1])
			}
		}
		k := 0
		for s := 1; s <= 2; s++ {
			for _, ty := range vPriceT {
				if got := RealPrice(ty, d, s); !c.near(got, w.rp[k]) {
					t.Errorf("day %v season %d t %d: realPrice %v want %v", d, s, ty, got, w.rp[k])
				}
				k++
			}
		}
	}
}

func TestEvents(t *testing.T) {
	for _, w := range vEvents {
		keys := []string{}
		for d := 0; d <= 30; d++ {
			ev, ok := EventOf(float64(d)+0.4, w.season)
			if ok && ev.Day != d {
				t.Errorf("season %d day %d: event day %d", w.season, d, ev.Day)
			}
			keys = append(keys, ev.Key)
		}
		if got := strings.Join(keys, ","); got != w.keys {
			t.Errorf("season %d events\n got %s\nwant %s", w.season, got, w.keys)
		}
	}
}

func TestBadges(t *testing.T) {
	for _, w := range vBadges {
		b, _ := BadgeOf(w.v)
		if b.Name != w.name {
			t.Errorf("badgeOf(%v) = %q want %q", w.v, b.Name, w.name)
		}
	}
}

func TestScenarios(t *testing.T) {
	c := &cmp{}
	defer c.log(t, "TestScenarios")
	for _, sc := range vScenarios {
		st := NewState(sc.t0)
		st.SeasonStart = sc.seasonStart
		st.Season = sc.season
		st.Born = sc.born
		st.Wallet = sc.wallet
		st.Value = sc.value
		if len(sc.acts) != len(sc.recs) {
			t.Fatalf("%s: %d acts, %d recs", sc.name, len(sc.acts), len(sc.recs))
		}
		for i, a := range sc.acts {
			var r result
			var err error
			st, r, err = apply(st, a)
			where := sc.name + "#" + strconv.Itoa(i) + " " + a.op
			c.checkRec(t, where, st, a, r, err, sc.recs[i])
			if t.Failed() {
				t.Fatalf("%s: stopping at the first diverging step", sc.name)
			}
		}
	}
}

// ocMany ignores duplicate ids (JS: new Set(ids)): [1,1,1,1] overclocks
// card 1 once, not up to the max level.
func TestOCManyDuplicates(t *testing.T) {
	st := NewState(0)
	st.Wallet = 1e6
	res, err := st.OCMany([]int{1, 1, 1, 1}, 0)
	if err != nil {
		t.Fatalf("ocMany: %s", err.Error())
	}
	if res.N != 1 || res.All != 1 || st.Cards[1].OC != 1 || intsStr(res.IDs) != "1" {
		t.Errorf("want one overclock, got n=%d all=%d oc=%d ids=%s", res.N, res.All, st.Cards[1].OC, intsStr(res.IDs))
	}
	p := st.OCPlan([]int{1, 1, 99, 1}, 0)
	if len(p.Items) != 1 {
		t.Errorf("plan has %d items, want 1", len(p.Items))
	}
}
