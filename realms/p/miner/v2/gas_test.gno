package miner

import (
	"math"
	"strconv"
	"testing"
)

// fexp must give math.Exp's bits: random arguments over the whole fast
// range, random bit patterns and the edges of the fallback.
func TestFexp(t *testing.T) {
	s := uint64(88172645463325252)
	bad := 0
	for i := 0; i < 60000; i++ {
		s ^= s << 13
		s ^= s >> 7
		s ^= s << 17
		var x float64
		switch i % 4 {
		case 0:
			x = float64(s%2000000000)/1e9 - 1
		case 1:
			x = float64(s%1418000000000)/1e9 - 709
		case 2:
			x = math.Float64frombits(s)
		default:
			x = float64(s%100000000) / 1e6 * cGrowth
		}
		if !sameBits(fexp(x), math.Exp(x)) {
			bad++
			if bad <= 5 {
				t.Errorf("fexp(%v) = %v, math.Exp = %v", x, fexp(x), math.Exp(x))
			}
		}
	}
	edges := []float64{0, math.Copysign(0, -1), 1e-300, -1e-9, 1.0 / (1 << 28), -1.0 / (1 << 28),
		708.9, -707.9, 709, -708, 709.78, -745.2, math.Inf(1), math.Inf(-1), math.NaN()}
	for _, x := range edges {
		if !sameBits(fexp(x), math.Exp(x)) {
			t.Errorf("edge fexp(%v) = %v, math.Exp = %v", x, fexp(x), math.Exp(x))
		}
	}
}

func sameBits(a, b float64) bool {
	if math.IsNaN(a) && math.IsNaN(b) {
		return true
	}
	return math.Float64bits(a) == math.Float64bits(b)
}

// groupsStr is a group list as text, in key order (order does not matter
// for the counts).
func groupsStr(gs []group) string {
	var n [64 * nModels]int
	for _, g := range gs {
		n[(g.t-1)*64+g.oc] += g.n
	}
	s := ""
	for k, c := range n {
		if c != 0 {
			s += strconv.Itoa(k/64+1) + "." + strconv.Itoa(k%64) + "x" + strconv.Itoa(c) + " "
		}
	}
	return s
}

// The group cache kept by the card methods must count the same cards as a
// fresh walk of the rigs, after every step of every golden scenario, and
// its per-group totals must be those of the counts.
func TestGroupCache(t *testing.T) {
	cached := 0
	for _, sc := range vScenarios {
		st := NewState(sc.t0)
		st.SeasonStart = sc.seasonStart
		st.Season = sc.season
		st.Born = sc.born
		st.Wallet = sc.wallet
		st.Value = sc.value
		for i, a := range sc.acts {
			st, _, _ = apply(st, a)
			where := sc.name + "#" + strconv.Itoa(i) + " " + a.op
			walk, _ := st.walkGroups()
			if st.gsOK {
				cached++
				if got, want := groupsStr(st.gs), groupsStr(walk); got != want {
					t.Fatalf("%s: cache %q, rigs %q", where, got, want)
				}
				for _, g := range st.gs {
					if g.n <= 0 || g.hn != float64(g.n)*g.mh || g.wn != float64(g.n)*g.w {
						t.Fatalf("%s: bad group %+v", where, g)
					}
				}
			}
		}
	}
	if cached == 0 {
		t.Fatal("the cache was never used")
	}
}

// A card outside the rigs turns the cache off; Touch drops it.
func TestGroupCacheOff(t *testing.T) {
	st := NewState(0)
	st.Cards[7] = &Card{T: 1}
	st.groups()
	if st.gsOK {
		t.Fatal("cached although a card is not installed")
	}
	st = NewState(0)
	st.groups()
	if !st.gsOK {
		t.Fatal("not cached")
	}
	st.Rigs[0][1] = 2
	st.Cards[2] = &Card{T: 3}
	st.Touch()
	if got := groupsStr(st.groups()); got != "1.0x1 3.0x1 " {
		t.Fatalf("after Touch: %q", got)
	}
}
