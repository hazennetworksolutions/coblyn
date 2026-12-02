package miner

import (
	"strconv"
	"testing"
)

// wantBadge is an independent statement of the badge rule (v2): the
// highest fixed threshold a result reaches, -1 below Copper. Other results
// play no part.
func wantBadge(v int64) int {
	mins := []int64{100000, 250000, 650000, 1300000, 2100000, 2700000, 3000000, 3300000, 4200000, 5200000}
	b := -1
	for i, m := range mins {
		if v >= m {
			b = i
		}
	}
	return b
}

func checkLadder(t *testing.T, name string, vals []int64) Cuts {
	t.Helper()
	var l Ladder
	for _, v := range vals {
		l.Add(v)
	}
	c := l.Cuts()
	nd, ns := 0, 0
	for _, v := range vals {
		want := wantBadge(v)
		if got := RankBadge(v); got != want {
			t.Fatalf("%s: result %d: badge %d want %d", name, v, got, want)
		}
		if want == DiamondIdx {
			nd++
		} else if want == SapphireIdx {
			ns++
		}
	}
	if c.NDiamond != nd || c.NSapphire != ns {
		t.Fatalf("%s: counts %d/%d want %d/%d", name, c.NDiamond, c.NSapphire, nd, ns)
	}
	if c.Diamond != 5200000 || c.Sapphire != 4200000 {
		t.Fatalf("%s: thresholds %d/%d", name, c.Diamond, c.Sapphire)
	}
	if l.Players != len(vals) {
		t.Fatalf("%s: players %d", name, l.Players)
	}
	return c
}

func TestBadgeThresholds(t *testing.T) {
	if len(Badges) != 10 || Badges[SapphireIdx].Min != 4200000 || Badges[DiamondIdx].Min != 5200000 {
		t.Fatalf("badge table changed: update wantBadge")
	}
	// 0, 1, 50 and 1000 players spread over 3.3M .. 6.3M
	for _, n := range []int{0, 1, 50, 1000} {
		vals := []int64{}
		for i := 0; i < n; i++ {
			vals = append(vals, 3300000+int64(i)*3000)
		}
		checkLadder(t, "spread "+strconv.Itoa(n), vals)
	}
	// edges
	for _, v := range []int64{0, 99999, 100000, 3299999, 3300000, 4199999, 4200000, 5199999, 5200000, 999999999} {
		if RankBadge(v) != wantBadge(v) {
			t.Errorf("edge %d: %d want %d", v, RankBadge(v), wantBadge(v))
		}
	}
	// below-Copper and below-Pearl results
	vals := []int64{5000000, 4000000, 3500000, 99999, 150000, 3200000}
	c := checkLadder(t, "mixed", vals)
	if c.NDiamond != 0 || c.NSapphire != 1 || RankBadge(3200000) != badgeIdx("Topaz") {
		t.Errorf("mixed: %+v", c)
	}
}

// Security review F1 (v1): clones tied at the top used to overflow the rank
// slots and take every Diamond and Sapphire away. With thresholds, ties and
// clones change nobody else's badge.
func TestClonesTakeNoBadge(t *testing.T) {
	honest := []int64{6000000, 5300000, 4900000, 4300000, 3400000}
	want := []int{DiamondIdx, DiamondIdx, SapphireIdx, SapphireIdx, PearlIdx}
	vals := append([]int64{}, honest...)
	for len(vals) < 100 {
		vals = append(vals, 200000)
	}
	before := checkLadder(t, "before", vals)
	for i := 0; i < 50; i++ {
		vals = append(vals, 6500000) // 50 clones tied above everyone
	}
	after := checkLadder(t, "clones", vals)
	for i, v := range honest {
		if RankBadge(v) != want[i] {
			t.Errorf("honest %d: badge %d want %d", v, RankBadge(v), want[i])
		}
	}
	if after.NDiamond != before.NDiamond+50 || after.NSapphire != before.NSapphire {
		t.Errorf("counts: before %+v after %+v", before, after)
	}
	// everyone tied at one value: all get that value's badge
	vals = []int64{}
	for i := 0; i < 20; i++ {
		vals = append(vals, 5200000)
	}
	if c := checkLadder(t, "all tied", vals); c.NDiamond != 20 {
		t.Errorf("all tied: %+v", c)
	}
}

func TestLadderMoves(t *testing.T) {
	var l Ladder
	l.Add(0)
	l.Add(99999)
	if l.Counted != 0 || l.PearlPlus != 0 || l.Players != 2 {
		t.Fatalf("%+v", l)
	}
	l.Move(99999, 100000)
	if l.Counted != 1 {
		t.Fatalf("copper: %d", l.Counted)
	}
	l.Move(100000, 3300000)
	l.Add(3300000)
	if l.Counted != 2 || l.PearlPlus != 2 || l.hist.Size() != 1 || l.hist.Get(ladderKey(3300000)).(int) != 2 {
		t.Fatalf("pearl: %+v", l)
	}
	l.Move(3300000, 4000000)
	if l.hist.Size() != 2 || l.hist.Get(ladderKey(3300000)).(int) != 1 {
		t.Fatalf("move up: size %d", l.hist.Size())
	}
	l.Move(4000000, 5)
	l.Remove(3300000)
	if l.Counted != 0 || l.PearlPlus != 0 || l.hist.Size() != 0 || l.Players != 2 {
		t.Fatalf("back down: %+v", l)
	}
	l.Move(5, 5) // no-op
	if ladderKey(2e18) != "999999999999999" || keyResult(ladderKey(3300000)) != 3300000 {
		t.Errorf("keys")
	}
	n := 0
	l.Add(4e6)
	l.Add(5e6)
	l.Add(5e6)
	l.Top(10, func(v int64, players int) bool {
		if n == 0 && (v != 5e6 || players != 2) || n == 1 && (v != 4e6 || players != 1) {
			t.Errorf("top %d: %d %d", n, v, players)
		}
		n++
		return false
	})
	if n != 2 {
		t.Errorf("top: %d entries", n)
	}
}

// wantPlace is an independent statement of Ladder.Place: at or above Pearl,
// ahead counts the better results and tied the equal ones; below Pearl the
// place is the fixed badge band (no badge below Copper).
func wantPlace(vals []int64, v int64) (ahead, tied int) {
	band := func(x int64) int64 {
		if x >= 3300000 {
			return x
		}
		b := int64(-1)
		for i := 0; i < PearlIdx; i++ {
			if float64(x) >= Badges[i].Min {
				b = int64(i)
			}
		}
		return b
	}
	bv := band(v)
	for _, w := range vals {
		bw := band(w)
		switch {
		case bw > bv:
			ahead++
		case bw == bv:
			tied++
		}
	}
	return ahead, tied
}

func TestLadderPlace(t *testing.T) {
	r := uint64(12345)
	next := func(n int64) int64 {
		r ^= r << 13
		r ^= r >> 7
		r ^= r << 17
		return int64(r % uint64(n))
	}
	for round := 0; round < 40; round++ {
		var l Ladder
		var vals []int64
		for i := 0; i < 60; i++ {
			v := next(7000000)
			if i%5 == 0 && len(vals) > 0 {
				v = vals[next(int64(len(vals)))] // ties
			}
			vals = append(vals, v)
			l.Add(v)
		}
		// moves and removals keep the counts right
		for i := 0; i < 20; i++ {
			j := next(int64(len(vals)))
			v := next(7000000)
			l.Move(vals[j], v)
			vals[j] = v
		}
		l.Remove(vals[0])
		vals = vals[1:]
		probes := append([]int64{0, 99999, 100000, 3299999, 3300000, 9000000}, vals...)
		for _, v := range probes {
			a, ti := l.Place(v)
			wa, wt := wantPlace(vals, v)
			if a != wa || ti != wt {
				t.Fatalf("round %d, v=%d: Place = %d,%d, want %d,%d", round, v, a, ti, wa, wt)
			}
		}
	}
}
