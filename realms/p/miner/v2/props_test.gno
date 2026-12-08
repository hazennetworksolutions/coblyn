package miner

// Property tests of the economy: the codec, settling and claiming, badges,
// the season ladder, rounding, and the purity of prices and events. Each
// runs on generated inputs from a seeded generator, so a failure is
// reproducible.

import (
	"math"
	"strconv"
	"testing"
)

// prRng is a seeded 64-bit LCG.
type prRng struct{ s uint64 }

func (r *prRng) n(k int) int {
	r.s = r.s*6364136223846793005 + 1442695040888963407
	return int((r.s >> 33) % uint64(k))
}

// f returns a float in [0, 1).
func (r *prRng) f() float64 { return float64(r.n(1<<30)) / float64(1<<30) }

// prT0 is day 1 of season 1 in these tests.
const prT0 = int64(1767225600000) + Day

// prFarm is a season-1 farm at day 1 (no newcomer boost) with money,
// unlocked models and a few cards: model 1 twice, models 2 and 3.
func prFarm() *State {
	st := NewState(prT0)
	st.SeasonStart = prT0 - Day
	st.Born = st.SeasonStart
	st.Wallet = 50000
	st.Value = 200000
	for _, ty := range []int{1, 2, 3} {
		if _, err := st.BuyCard(ty, prT0, false); err != nil {
			panic(err.Error())
		}
	}
	return st
}

// prCopy is a copy of st through the codec (fresh caches).
func prCopy(st *State) *State {
	c, err := Decode(Encode(st))
	if err != nil {
		panic(err.Error())
	}
	return c
}

// prAct is a random action at time now for st: every op, with arguments
// that are sometimes invalid, and claims.
func prAct(r *prRng, st *State, now int64) vAct {
	id := 1 + r.n(st.NextID+1)
	switch r.n(13) {
	case 0, 1, 2:
		return vAct{at: now, op: "b", a: 1 + r.n(8), b: r.n(4) / 3}
	case 3:
		return vAct{at: now, op: "o", a: r.n(4)}
	case 4:
		return vAct{at: now, op: "s", a: id}
	case 5:
		return vAct{at: now, op: "c", a: id}
	case 6:
		return vAct{at: now, op: "C", ids: []int{id, 1 + r.n(st.NextID+1)}}
	case 7:
		return vAct{at: now, op: "w", a: r.n(len(st.Rigs) + 1), b: 1 + r.n(8), c: r.n(4) / 3}
	case 8:
		return vAct{at: now, op: "r"}
	case 9:
		return vAct{at: now, op: "m"}
	case 10:
		return vAct{at: now, op: "u"}
	default:
		return vAct{at: now, op: "K"}
	}
}

func prNear(a, b float64) bool {
	if a == b {
		return true
	}
	return math.Abs(a-b) <= 1e-12*math.Max(math.Abs(a), math.Abs(b))
}

// prRandomState is an arbitrary state, not necessarily one the game can
// reach: the codec must keep any state whose strings avoid its separators.
func prRandomState(r *prRng) *State {
	fl := func() float64 {
		switch r.n(6) {
		case 0:
			return float64(r.n(1 << 30))
		case 1:
			return -r.f() * 1e6
		case 2:
			return r.f()
		case 3:
			return 0
		default:
			return r.f() * math.Pow(10, float64(r.n(16)))
		}
	}
	st := NewState(int64(r.n(1<<30)) * 1000)
	st.Wallet, st.Pool, st.Mined, st.Value, st.SpentElec = fl(), fl(), fl(), fl(), fl()
	st.LastClaim = st.Last - int64(r.n(1<<20))
	st.SeasonStart = st.Last - int64(r.n(1<<30))
	st.Born = st.SeasonStart + int64(r.n(1000))
	st.Room, st.Watch, st.Season = r.n(len(Rooms)), r.n(3), 1+r.n(50)
	st.Cards = map[int]*Card{}
	ids := []int{}
	for i, n := 0, r.n(40); i < n; i++ {
		id := 1 + r.n(200)
		if st.Cards[id] == nil {
			ids = append(ids, id)
		}
		st.Cards[id] = &Card{T: 1 + r.n(16), OC: r.n(4), RGB: r.n(3) == 0}
	}
	st.NextID = 201 + r.n(10)
	st.Rigs = [][]int{}
	for i, n := 0, r.n(6); i < n; i++ {
		rig := make([]int, r.n(9))
		for k := range rig {
			if len(ids) > 0 && r.n(4) > 0 {
				rig[k] = ids[r.n(len(ids))]
			}
		}
		st.Rigs = append(st.Rigs, rig)
	}
	for i, n := 0, r.n(4); i < n; i++ {
		st.OffersBought = append(st.OffersBought, strconv.Itoa(r.n(28))+":"+strconv.Itoa(r.n(3)))
	}
	for i, n := 0, r.n(5); i < n; i++ {
		b, ev := "", ""
		if r.n(3) > 0 {
			b = Badges[r.n(len(Badges))].Name
		}
		if r.n(2) == 0 {
			ev = Events[r.n(len(Events))].Key
		}
		st.History = append(st.History, HistoryEntry{Season: 1 + i, Value: fl(), Mined: fl(), Badge: b, Room: r.n(6), Event: ev})
	}
	return st
}

// Decode(Encode(st)) is st, exactly, for arbitrary generated states.
func TestCodecRoundTripRandomStates(t *testing.T) {
	r := &prRng{7}
	for i := 0; i < 150; i++ {
		roundTrip(t, "random "+strconv.Itoa(i), prRandomState(r))
	}
}

// The encoding is complete: a decoded copy, played with the same actions,
// gives the same results and the same state bit for bit, at every step of
// a random game (the original's group cache dropped, so both walk their
// rigs afresh).
func TestDecodedCopyPlaysAlike(t *testing.T) {
	for _, seed := range []uint64{3, 99} {
		r := &prRng{seed}
		st := prFarm()
		now := prT0
		for i := 0; i < 70; i++ {
			now += int64(r.n(int(3 * Hour)))
			a := prAct(r, st, now)
			c := prCopy(st)
			st.Touch()
			var r1, r2 result
			var e1, e2 error
			st, r1, e1 = apply(st, a)
			c, r2, e2 = apply(c, a)
			where := "seed " + strconv.FormatUint(seed, 10) + " step " + strconv.Itoa(i) + " " + a.op
			if (e1 == nil) != (e2 == nil) || e1 != nil && e1.Error() != e2.Error() {
				t.Fatalf("%s: errors differ", where)
			}
			if !sameBits(r1.ret, r2.ret) || r1.extra != r2.extra {
				t.Fatalf("%s: results differ", where)
			}
			if d := sameState(st, c); d != "" {
				t.Fatalf("%s: %s", where, d)
			}
		}
	}
}

// The group cache only reorders the float sums of a settle: a state that
// keeps its cache over many actions stays within 1e-12 (relative) of a
// copy that walks its rigs afresh at every step, and has the same cards.
func TestGroupCacheOnlyRounding(t *testing.T) {
	r := &prRng{11}
	st := prFarm()
	fresh := prCopy(st)
	now := prT0
	for i := 0; i < 70; i++ {
		now += int64(r.n(int(3 * Hour)))
		a := prAct(r, st, now)
		var e1, e2 error
		st, _, e1 = apply(st, a)
		fresh.Touch()
		fresh, _, e2 = apply(fresh, a)
		where := "step " + strconv.Itoa(i) + " " + a.op
		if (e1 == nil) != (e2 == nil) {
			t.Fatalf("%s: errors differ", where)
		}
		if cardsStr(st) != cardsStr(fresh) || rigsStr(st) != rigsStr(fresh) || st.Room != fresh.Room || st.Watch != fresh.Watch {
			t.Fatalf("%s: farms differ", where)
		}
		for k, x := range []float64{st.Wallet - fresh.Wallet, st.Mined - fresh.Mined, st.Value - fresh.Value, st.SpentElec - fresh.SpentElec} {
			ref := []float64{st.Wallet, st.Mined, st.Value, st.SpentElec}[k]
			if math.Abs(x) > 1e-12*math.Max(1, math.Abs(ref)) {
				t.Fatalf("%s: float %d differs by %v", where, k, x)
			}
		}
	}
}

// Encode and JSON do not depend on the order in which cards were added to
// the map.
func TestEncodeIgnoresInsertionOrder(t *testing.T) {
	a, b := NewState(prT0), NewState(prT0)
	a.Cards, b.Cards = map[int]*Card{}, map[int]*Card{}
	ids := []int{9, 2, 31, 4, 17, 5, 6, 1}
	for i, id := range ids {
		a.Cards[id] = &Card{T: 1 + i%4, OC: i % 3, RGB: i%2 == 0}
	}
	for i := len(ids) - 1; i >= 0; i-- {
		b.Cards[ids[i]] = &Card{T: 1 + i%4, OC: i % 3, RGB: i%2 == 0}
	}
	a.Rigs = [][]int{{1, 2, 4, 5}, {6, 9, 17, 31}}
	b.Rigs = [][]int{{1, 2, 4, 5}, {6, 9, 17, 31}}
	a.NextID, b.NextID = 32, 32
	if Encode(a) != Encode(b) {
		t.Fatalf("encodings differ:\n%s\n%s", Encode(a), Encode(b))
	}
	if a.JSON() != b.JSON() {
		t.Fatalf("JSON differs")
	}
}

// Settling twice to the same time is settling once; the second settle mines
// nothing.
func TestSettleTwiceIsOnce(t *testing.T) {
	for _, dt := range []int64{0, 1, Hour / 2, 5 * Hour, 30 * Hour} {
		a, b := prFarm(), prFarm()
		a.Settle(prT0 + dt)
		if got := a.Settle(prT0 + dt); got != 0 {
			t.Fatalf("dt %d: second settle mined %v", dt, got)
		}
		b.Settle(prT0 + dt)
		if d := sameState(a, b); d != "" {
			t.Fatalf("dt %d: %s", dt, d)
		}
	}
}

// Settling to an earlier time than the last settle changes nothing: time
// never runs backwards.
func TestSettleNeverGoesBack(t *testing.T) {
	st := prFarm()
	st.Settle(prT0 + 6*Hour)
	enc := Encode(st)
	for _, back := range []int64{prT0 + 6*Hour - 1, prT0 + Hour, prT0, 0} {
		if got := st.Settle(back); got != 0 || Encode(st) != enc {
			t.Fatalf("settle back to %d changed the farm (mined %v)", back, got)
		}
	}
}

// A second Claim at the same time pays nothing and changes nothing.
func TestClaimTwiceIsOnce(t *testing.T) {
	st := prFarm()
	got := st.Claim(prT0 + 7*Hour)
	if got <= 0 {
		t.Fatalf("first claim paid %v", got)
	}
	enc := Encode(st)
	if again := st.Claim(prT0 + 7*Hour); again != 0 || Encode(st) != enc {
		t.Fatalf("second claim paid %v", again)
	}
	if st.Pool != 0 || st.LastClaim != prT0+7*Hour {
		t.Fatalf("pool %v, lastClaim %d", st.Pool, st.LastClaim)
	}
}

// Mining stops at the end of the monitoring window (12, 24 or 48 h after
// the last claim): settling days later gives the same amounts.
func TestSettleStopsAtWindow(t *testing.T) {
	for w := range WatchTiers {
		a, b := prFarm(), prFarm()
		a.Watch, b.Watch = w, w
		end := prT0 + int64(WatchTiers[w])*Hour
		a.Settle(end)
		b.Settle(end + 3*Day)
		for k, x := range [][2]float64{{a.Mined, b.Mined}, {a.Value, b.Value}, {a.Pool, b.Pool}, {a.SpentElec, b.SpentElec}} {
			if !sameBits(x[0], x[1]) {
				t.Fatalf("watch %d, float %d: %v vs %v", w, k, x[0], x[1])
			}
		}
		if a.Mined <= 0 || b.Last != end+3*Day || !b.Stopped(end) || a.Stopped(end-1) {
			t.Fatalf("watch %d: mined %v, last %d", w, a.Mined, b.Last)
		}
	}
}

// Mining stops at the season end, whatever is left of the window.
func TestSettleStopsAtSeasonEnd(t *testing.T) {
	mk := func() *State { // four newest cards in the cheapest power: still mining on day 27
		st := NewState(prT0)
		st.SeasonStart, st.Born = prT0-Day, prT0-Day
		st.Room, st.Watch = len(Rooms)-1, 2
		st.Rigs = [][]int{{1, 2, 3, 4, 0, 0, 0, 0}}
		st.Cards = map[int]*Card{1: {T: 16}, 2: {T: 16}, 3: {T: 16}, 4: {T: 16}}
		st.NextID = 5
		st.Last = st.SeasonEnd() - 10*Hour
		st.LastClaim = st.Last
		return st
	}
	a, b, c := mk(), mk(), mk()
	a.Settle(a.SeasonEnd())
	b.Settle(b.SeasonEnd() + 30*Hour)
	c.Settle(c.SeasonEnd() - Hour)
	if !sameBits(a.Value, b.Value) || !sameBits(a.Mined, b.Mined) || !sameBits(a.SpentElec, b.SpentElec) {
		t.Fatalf("mined past the season end: %v vs %v", a.Value, b.Value)
	}
	if !(c.Value < a.Value) {
		t.Fatalf("the last hour mined nothing: %v vs %v", c.Value, a.Value)
	}
	if !a.SeasonOver(a.SeasonEnd()) || a.SeasonOver(a.SeasonEnd()-1) {
		t.Fatalf("SeasonOver edge")
	}
}

// Settling in pieces at whole steps gives the amounts of one settle, up to
// float rounding (the sums are added in a different order).
func TestSettleSplitMatchesWhole(t *testing.T) {
	for _, cut := range []int64{Hour, 5 * Hour, 11 * Hour} {
		a, b := prFarm(), prFarm()
		a.Settle(prT0 + cut)
		a.Settle(prT0 + 12*Hour)
		b.Settle(prT0 + 12*Hour)
		if !prNear(a.Mined, b.Mined) || !prNear(a.Value, b.Value) || !prNear(a.SpentElec, b.SpentElec) || !prNear(a.Pool, b.Pool) {
			t.Fatalf("cut %d: %v/%v vs %v/%v", cut, a.Mined, a.Value, b.Mined, b.Value)
		}
	}
}

// Badges: thresholds strictly ascend, RankBadge never goes down as the
// result grows, agrees with BadgeOf, and every badge's start cards are real
// models.
func TestRankBadgeMonotone(t *testing.T) {
	for i := 1; i < len(Badges); i++ {
		if !(Badges[i].Min > Badges[i-1].Min) {
			t.Fatalf("thresholds not ascending at %s", Badges[i].Name)
		}
	}
	for _, b := range Badges {
		if len(b.Start) == 0 || len(b.Start) > 4 {
			t.Fatalf("%s: %d start cards", b.Name, len(b.Start))
		}
		for _, ty := range b.Start {
			if !validModel(ty) || Models[ty-1].Release != 0 {
				t.Fatalf("%s: start card %d", b.Name, ty)
			}
		}
	}
	prev := -1
	check := func(v int64) {
		got := RankBadge(v)
		b, ok := BadgeOf(float64(v))
		if ok != (got >= 0) || ok && b.Name != Badges[got].Name {
			t.Fatalf("%d: RankBadge %d, BadgeOf %q", v, got, b.Name)
		}
		if got < prev {
			t.Fatalf("%d: badge went down from %d to %d", v, prev, got)
		}
		prev = got
	}
	for v := int64(-5); v < 6000000; v += 4999 {
		check(v)
	}
	prev = -1
	for _, b := range Badges {
		check(int64(b.Min) - 1)
		check(int64(b.Min))
	}
}

// Ladder counters follow every Add, Move and Remove of random results:
// Players, Counted and PearlPlus are the counts of the recorded results,
// the histogram and the bands add up to them, and Cuts counts the results
// at the Sapphire and Diamond thresholds.
func TestLadderCountersRandom(t *testing.T) {
	for _, seed := range []uint64{1, 5, 1234} {
		r := &prRng{seed}
		var l Ladder
		vals := []int64{}
		v := func() int64 {
			if r.n(4) == 0 {
				return int64(Badges[r.n(len(Badges))].Min) - int64(r.n(2)) // at or just below a threshold
			}
			return int64(r.n(7000000))
		}
		for i := 0; i < 250; i++ {
			switch k := r.n(5); {
			case k < 2 || len(vals) == 0:
				x := v()
				l.Add(x)
				vals = append(vals, x)
			case k < 4:
				j := r.n(len(vals))
				x := v()
				l.Move(vals[j], x)
				vals[j] = x
			default:
				j := r.n(len(vals))
				l.Remove(vals[j])
				vals = append(vals[:j], vals[j+1:]...)
			}
			counted, pearl, nd, ns := 0, 0, 0, 0
			for _, x := range vals {
				if x >= copperMinI {
					counted++
				}
				if x >= pearlMinI {
					pearl++
				}
				if x >= diamondMin {
					nd++
				} else if x >= sapphireMin {
					ns++
				}
			}
			hist := 0
			l.hist.Iterate("", "", func(_ string, x any) bool {
				if x.(int) <= 0 {
					t.Fatalf("empty histogram entry")
				}
				hist += x.(int)
				return false
			})
			band := 0
			for _, x := range l.band {
				band += x
			}
			c := l.Cuts()
			where := "seed " + strconv.FormatUint(seed, 10) + " op " + strconv.Itoa(i)
			if l.Players != len(vals) || l.Counted != counted || l.PearlPlus != pearl || hist != pearl ||
				band != counted-pearl || c.NDiamond != nd || c.NSapphire != ns {
				t.Fatalf("%s: %d/%d/%d hist %d band %d cuts %d/%d, want %d/%d/%d cuts %d/%d", where, l.Players, l.Counted,
					l.PearlPlus, hist, band, c.NDiamond, c.NSapphire, len(vals), counted, pearl, nd, ns)
			}
		}
	}
}

// Move(old, v) is Remove(old) then Add(v): same counters, cuts and places.
func TestLadderMoveIsRemoveAdd(t *testing.T) {
	r := &prRng{77}
	var a, b Ladder
	vals := []int64{}
	for i := 0; i < 60; i++ {
		x := int64(r.n(7000000))
		a.Add(x)
		b.Add(x)
		vals = append(vals, x)
	}
	for i := 0; i < 120; i++ {
		j := r.n(len(vals))
		x := int64(r.n(7000000))
		if i%10 == 0 {
			x = vals[j] // a move to the same result
		}
		a.Move(vals[j], x)
		b.Remove(vals[j])
		b.Add(x)
		vals[j] = x
		if a.Players != b.Players || a.Counted != b.Counted || a.PearlPlus != b.PearlPlus || a.Cuts() != b.Cuts() {
			t.Fatalf("op %d: counters differ", i)
		}
		for _, p := range []int64{0, 99999, 3300000, x, vals[r.n(len(vals))]} {
			a1, t1 := a.Place(p)
			a2, t2 := b.Place(p)
			if a1 != a2 || t1 != t2 {
				t.Fatalf("op %d: Place(%d) %d,%d vs %d,%d", i, p, a1, t1, a2, t2)
			}
		}
	}
}

// Top lists the results of at least Pearl, best first, each once with its
// player count; it stops after n entries or when the callback says so.
func TestLadderTopOrder(t *testing.T) {
	r := &prRng{21}
	var l Ladder
	for i := 0; i < 300; i++ {
		x := int64(3000000 + r.n(4000000))
		if i%3 == 0 {
			x = int64(3300000 + 100000*r.n(30)) // ties
		}
		l.Add(x)
	}
	all := []int64{}
	sum := 0
	l.Top(1000, func(v int64, players int) bool {
		if len(all) > 0 && v >= all[len(all)-1] {
			t.Fatalf("not strictly descending at %d", v)
		}
		if v < pearlMinI || players < 1 {
			t.Fatalf("entry %d x%d", v, players)
		}
		all = append(all, v)
		sum += players
		return false
	})
	if sum != l.PearlPlus || len(all) != l.hist.Size() {
		t.Fatalf("top: %d players in %d entries, want %d in %d", sum, len(all), l.PearlPlus, l.hist.Size())
	}
	k := 0
	l.Top(5, func(v int64, _ int) bool {
		if v != all[k] {
			t.Fatalf("top 5, entry %d: %d want %d", k, v, all[k])
		}
		k++
		return false
	})
	n := 0
	l.Top(100, func(int64, int) bool { n++; return n == 3 })
	if k != 5 || n != 3 {
		t.Fatalf("limits: %d entries for n=5, %d before the stop", k, n)
	}
}

// JSRound is JS Math.round: halves go up (toward +Inf), and values just
// below a half go down.
func TestJSRoundHalves(t *testing.T) {
	cases := [][2]float64{
		{0.5, 1}, {1.5, 2}, {2.5, 3}, {-0.5, 0}, {-1.5, -1}, {-2.5, -2}, {-0.49, 0}, {-0.51, -1},
		{0.49999999999999994, 0}, {1.4999999999999998, 1}, {3299999.5, 3300000}, {math.Nextafter(3299999.5, 0), 3299999},
		{4503599627370495.5, 4503599627370496}, {-4503599627370495.5, -4503599627370495},
		{1e300, 1e300}, {-1e300, -1e300}, {0, 0},
	}
	for _, c := range cases {
		if got := JSRound(c[0]); got != c[1] {
			t.Errorf("JSRound(%v) = %v, want %v", c[0], got, c[1])
		}
	}
	r := &prRng{5}
	for i := 0; i < 2000; i++ {
		x := (r.f() - 0.5) * math.Pow(10, float64(r.n(12)))
		y := JSRound(x)
		if y != math.Floor(y) || y-x > 0.5 || x-y >= 0.5 {
			t.Fatalf("JSRound(%v) = %v", x, y)
		}
	}
}

// floor and modPos, the gas-cheap replacements, give math.Floor and
// math.Mod bit for bit. modPos is exact when q*m is (m an integer or a
// half, as the 7-day halving cycle it serves); for m = 0.3 it is not.
func TestFloorModPosMatchMath(t *testing.T) {
	edges := []float64{0, math.Copysign(0, -1), 0.5, -0.5, 1, -1, 1 - 1e-16, -1 + 1e-16, 4503599627370495.5,
		-4503599627370495.5, 4503599627370496, -4503599627370496, 1e20, -1e20, math.Inf(1), math.Inf(-1), math.NaN()}
	for _, x := range edges {
		if !sameBits(floor(x), math.Floor(x)) {
			t.Errorf("floor(%v) = %v", x, floor(x))
		}
	}
	r := &prRng{9}
	for i := 0; i < 500; i++ {
		x := (r.f() - 0.5) * math.Pow(10, float64(r.n(15)))
		if !sameBits(floor(x), math.Floor(x)) {
			t.Fatalf("floor(%v) = %v", x, floor(x))
		}
		ax := math.Abs(x)
		for _, m := range []float64{7, 28, 1, 3, 2.5} {
			if !sameBits(modPos(ax, m), math.Mod(ax, m)) {
				t.Fatalf("modPos(%v, %v) = %v, math.Mod %v", ax, m, modPos(ax, m), math.Mod(ax, m))
			}
		}
	}
}

// An action the economy refuses only settles the farm up to its time (like
// the client); BuyOffer refuses before it settles and changes nothing.
func TestRefusalOnlySettles(t *testing.T) {
	now := prT0 + 3*Hour
	cases := []struct {
		name    string
		setup   func(st *State)
		do      func(st *State) error
		want    error
		settles bool
	}{
		{"unknown model", nil, func(st *State) error { _, e := st.BuyCard(99, now, false); return e }, ErrNoModel, true},
		{"not released", nil, func(st *State) error { _, e := st.BuyCard(16, now, false); return e }, ErrNotReleased, true},
		{"no rgb", nil, func(st *State) error { _, e := st.BuyCard(1, now, true); return e }, ErrNoRGB, true},
		{"locked", func(st *State) { st.Value = 0 }, func(st *State) error { _, e := st.BuyCard(4, now, false); return e }, ErrLocked, true},
		{"no slot", nil, func(st *State) error { _, e := st.BuyCard(1, now, false); return e }, ErrNoSlot, true}, // 4 cards, 4 slots
		{"poor card", func(st *State) { st.SellCard(4, prT0); st.Wallet = 0 }, func(st *State) error { _, e := st.BuyCard(1, now, false); return e }, ErrNotEnough, true},
		{"no card", nil, func(st *State) error { _, e := st.SellCard(99, now); return e }, ErrNoCard, true},
		{"oc no card", nil, func(st *State) error { _, e := st.Overclock(99, now); return e }, ErrNoCard, true},
		{"max oc", func(st *State) { st.Cards[1].OC = 3; st.Touch() }, func(st *State) error { _, e := st.Overclock(1, now); return e }, ErrMaxOC, true},
		{"poor oc", func(st *State) { st.Wallet = 0 }, func(st *State) error { _, e := st.Overclock(1, now); return e }, ErrNotEnough, true},
		{"room full", nil, func(st *State) error { _, e := st.BuyRig(now); return e }, ErrRoomFull, true},
		{"poor room", func(st *State) { st.Wallet = 0 }, func(st *State) error { _, e := st.MoveRoom(now); return e }, ErrNotEnough, true},
		{"largest room", func(st *State) { st.Room = len(Rooms) - 1 }, func(st *State) error { _, e := st.MoveRoom(now); return e }, ErrLargestRoom, true},
		{"top watch", func(st *State) { st.Watch = 2 }, func(st *State) error { _, e := st.UpgradeWatch(now); return e }, ErrTopWatch, true},
		{"no rig", nil, func(st *State) error { _, e := st.RigSwap(3, 1, now, false); return e }, ErrNoRig, true},
		{"empty oc", nil, func(st *State) error { _, e := st.OCMany([]int{}, now); return e }, ErrNoOCGain, true},
		{"no offer", nil, func(st *State) error { _, e := st.BuyOffer(3, now); return e }, ErrNoOffer, false},
		{"offer taken", func(st *State) { st.SellCard(4, prT0); st.BuyOffer(0, prT0) }, func(st *State) error { _, e := st.BuyOffer(0, now); return e }, ErrOfferTaken, false},
	}
	for _, c := range cases {
		base := prFarm()
		if c.setup != nil {
			c.setup(base)
		}
		want := prCopy(base)
		if c.settles {
			want.Settle(now)
		}
		got := prCopy(base)
		err := c.do(got)
		if err != c.want {
			t.Fatalf("%s: error %v, want %v", c.name, err, c.want)
		}
		if d := sameState(want, got); d != "" {
			t.Fatalf("%s: %s", c.name, d)
		}
	}
}

// Every op the game can apply keeps the farm consistent, over random play:
// every installed id is a card and every card is installed once, ids stay
// below NextID, rigs have the room's slot count, the wallet and pool never
// go negative, and mined, value, spent electricity and the clock never go
// back.
func TestRandomPlayInvariants(t *testing.T) {
	for _, seed := range []uint64{2, 8, 31} {
		r := &prRng{seed}
		st := prFarm()
		st.Wallet = 1e6
		st.Value = 1e6
		now := prT0
		for i := 0; i < 90; i++ {
			now += int64(r.n(int(4 * Hour)))
			a := prAct(r, st, now)
			m0, v0, e0, l0 := st.Mined, st.Value, st.SpentElec, st.Last
			st, _, _ = apply(st, a)
			where := "seed " + strconv.FormatUint(seed, 10) + " step " + strconv.Itoa(i) + " " + a.op
			room := Rooms[st.Room]
			if len(st.Rigs) < 1 || len(st.Rigs) > room.Rigs {
				t.Fatalf("%s: %d rigs in %s", where, len(st.Rigs), room.Name)
			}
			seen := map[int]bool{}
			for _, rig := range st.Rigs {
				if len(rig) != room.Slots {
					t.Fatalf("%s: rig of %d slots in %s", where, len(rig), room.Name)
				}
				for _, id := range rig {
					if id == 0 {
						continue
					}
					c := st.Cards[id]
					if c == nil || seen[id] || id >= st.NextID {
						t.Fatalf("%s: slot id %d", where, id)
					}
					if c.OC < 0 || c.OC > cOCMax || !validModel(c.T) || c.RGB && !RGBOk(c.T) {
						t.Fatalf("%s: card %d %+v", where, id, *c)
					}
					seen[id] = true
				}
			}
			if len(seen) != len(st.Cards) {
				t.Fatalf("%s: %d cards, %d installed", where, len(st.Cards), len(seen))
			}
			if st.Wallet < 0 || st.Pool < 0 || st.Mined < m0 || st.Value < v0 || st.SpentElec < e0 || st.Last < l0 ||
				st.LastClaim > st.Last || st.Watch < 0 || st.Watch >= len(WatchTiers) {
				t.Fatalf("%s: wallet %v pool %v mined %v value %v", where, st.Wallet, st.Pool, st.Mined, st.Value)
			}
		}
	}
}

// Prices are the same for every farm of a season: they depend on the day
// and the season, not on what the farm owns (so playing late gives no
// hindsight).
func TestPricesSameForEveryone(t *testing.T) {
	a := prFarm()
	b := NewState(prT0 - Day)
	b.SeasonStart, b.Born = a.SeasonStart, prT0+5*Day
	b.Wallet, b.Value, b.Room, b.Watch, b.Mined = 1e7, 4e6, 4, 2, 123456
	for d := int64(0); d < 28*24; d += 7 {
		now := a.SeasonStart + d*Hour + 1234
		day := a.DayOf(now)
		for ty := 1; ty <= nModels; ty++ {
			if !Released(ty, day) {
				continue
			}
			if !sameBits(a.CardPrice(ty, now), b.CardPrice(ty, now)) ||
				RGBOk(ty) && !sameBits(a.EditionPrice(ty, now, true), b.EditionPrice(ty, now, true)) {
				t.Fatalf("day %v, model %d: prices differ", day, ty)
			}
		}
		if !sameBits(a.Px(now, 1000), b.Px(now, 1000)) {
			t.Fatalf("day %v: px differs", day)
		}
	}
}

// The day's offers are the same for every farm with the same value (the
// value unlocks models), whatever else it owns or has bought.
func TestOffersSameForEveryone(t *testing.T) {
	a := prFarm()
	b := NewState(prT0 - Day)
	b.SeasonStart, b.Value = a.SeasonStart, a.Value
	b.Wallet, b.Room, b.Watch = 1e7, 3, 1
	b.OffersBought = []string{"1:0", "1:2"}
	changes := 0
	var prev string
	for d := int64(0); d < 28; d++ {
		now := a.SeasonStart + d*Day + 5*Hour
		oa, ob := a.Offers(now), b.Offers(now)
		if len(oa) != 3 || len(oa) != len(ob) {
			t.Fatalf("day %d: %d vs %d offers", d, len(oa), len(ob))
		}
		s := ""
		for k := range oa {
			if oa[k] != ob[k] {
				t.Fatalf("day %d, offer %d differs", d, k)
			}
			s += strconv.Itoa(oa[k].T) + "/" + JSNum(oa[k].Price) + " "
		}
		if s != prev {
			changes++
		}
		prev = s
	}
	if changes < 20 {
		t.Fatalf("offers changed only %d times in 28 days", changes)
	}
}

// Buying a card and selling it back at once always loses BLK: the refund is
// floor(price × 0.4), or × 0.62 for an RGB edition.
func TestBuySellLosesValue(t *testing.T) {
	st := prFarm()
	st.Wallet, st.Value = 1e9, 1e9
	now := st.SeasonStart + 22*Day + 3*Hour // every generation released
	st.SellCard(4, now)                     // a free slot
	for ty := 1; ty <= nModels; ty++ {
		for _, rgb := range []bool{false, true} {
			if rgb && !RGBOk(ty) {
				continue
			}
			price := st.EditionPrice(ty, now, rgb)
			w0 := st.Wallet
			id, err := st.BuyCard(ty, now, rgb)
			if err != nil {
				t.Fatalf("buy %d: %s", ty, err.Error())
			}
			back, err := st.SellCard(id, now)
			if err != nil {
				t.Fatalf("sell %d: %s", ty, err.Error())
			}
			k := SellBack
			if rgb {
				k = cRGBSellBack
			}
			if back != math.Floor(st.CardPrice(ty, now)*k) || !(back < price) || st.Wallet != w0-price+back {
				t.Fatalf("model %d rgb %v: price %v, back %v", ty, rgb, price, back)
			}
		}
	}
}

// Stopped turns true exactly at the end of the monitoring window, which
// each watch tier lengthens.
func TestStoppedAtWindowEdge(t *testing.T) {
	st := prFarm()
	st.LastClaim = prT0
	for w, h := range WatchTiers {
		st.Watch = w
		end := prT0 + int64(h)*Hour
		if st.Stopped(end-1) || !st.Stopped(end) || st.WatchHours() != h {
			t.Fatalf("watch %d: window edge", w)
		}
		if w > 0 && !(h > WatchTiers[w-1] && WatchTierPrice[w] > WatchTierPrice[w-1]) {
			t.Fatalf("watch %d: tiers must grow in hours and price", w)
		}
	}
}

// Noise depends only on the whole day and the salt, and stays in [-1, 1).
func TestNoisePure(t *testing.T) {
	pos, neg := 0, 0
	for d := 0; d < 60; d++ {
		for salt := 0; salt < 100; salt += 7 {
			x := Noise(float64(d), salt)
			if x != Noise(float64(d)+0.999, salt) || x != Noise(float64(d)+0.5, salt) {
				t.Fatalf("day %d salt %d: noise changes within the day", d, salt)
			}
			if x < -1 || x >= 1 {
				t.Fatalf("day %d salt %d: %v", d, salt, x)
			}
			if x > 0 {
				pos++
			} else {
				neg++
			}
		}
	}
	if pos < 200 || neg < 200 {
		t.Fatalf("noise is lopsided: %d positive, %d not", pos, neg)
	}
}

// The event calendar: one event at most per day, fixed for the whole day
// and the season; none on days 0 and 1, on halving days or after day 27;
// every season has some.
func TestEventCalendar(t *testing.T) {
	for season := 1; season <= 20; season++ {
		n := 0
		for d := 0; d < 31; d++ {
			e, ok := EventOf(float64(d)+0.1, season)
			e2, ok2 := EventOf(float64(d)+0.9, season)
			if ok != ok2 || e != e2 {
				t.Fatalf("season %d day %d: event changes within the day", season, d)
			}
			if !ok {
				continue
			}
			if d < 2 || d%7 == 0 || d >= 28 || e.Day != d {
				t.Fatalf("season %d: event %s on day %d", season, e.Key, d)
			}
			n++
		}
		if n == 0 {
			t.Fatalf("season %d has no event", season)
		}
	}
}
