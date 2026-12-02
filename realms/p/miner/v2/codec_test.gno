package miner

import (
	"math"
	"strconv"
	"strings"
	"testing"
)

// sameState: a and b are equal field by field, floats bit for bit.
func sameState(a, b *State) string {
	fa := []float64{a.Wallet, a.Pool, a.Mined, a.Value, a.SpentElec}
	fb := []float64{b.Wallet, b.Pool, b.Mined, b.Value, b.SpentElec}
	for i := range fa {
		if math.Float64bits(fa[i]) != math.Float64bits(fb[i]) {
			return "float " + strconv.Itoa(i) + ": " + JSNum(fa[i]) + " vs " + JSNum(fb[i])
		}
	}
	if a.Last != b.Last || a.LastClaim != b.LastClaim || a.SeasonStart != b.SeasonStart || a.Born != b.Born {
		return "times"
	}
	if a.Room != b.Room || a.NextID != b.NextID || a.Watch != b.Watch || a.Season != b.Season {
		return "room/nextId/watch/season"
	}
	if len(a.Rigs) != len(b.Rigs) {
		return "rig count"
	}
	for i := range a.Rigs {
		if len(a.Rigs[i]) != len(b.Rigs[i]) {
			return "rig " + strconv.Itoa(i) + " size"
		}
	}
	if rigsStr(a) != rigsStr(b) {
		return "rigs " + rigsStr(a) + " vs " + rigsStr(b)
	}
	if len(a.Cards) != len(b.Cards) || cardsStr(a) != cardsStr(b) {
		return "cards " + cardsStr(a) + " vs " + cardsStr(b)
	}
	if len(a.OffersBought) != len(b.OffersBought) || strings.Join(a.OffersBought, ",") != strings.Join(b.OffersBought, ",") {
		return "offers"
	}
	if len(a.History) != len(b.History) {
		return "history size"
	}
	for i := range a.History {
		x, y := a.History[i], b.History[i]
		if x.Season != y.Season || math.Float64bits(x.Value) != math.Float64bits(y.Value) ||
			math.Float64bits(x.Mined) != math.Float64bits(y.Mined) || x.Badge != y.Badge || x.Room != y.Room || x.Event != y.Event {
			return "history " + strconv.Itoa(i)
		}
	}
	if a.JSON() != b.JSON() {
		return "json"
	}
	return ""
}

func roundTrip(t *testing.T, where string, st *State) string {
	t.Helper()
	enc := Encode(st)
	got, err := Decode(enc)
	if err != nil {
		t.Fatalf("%s: decode %q: %s", where, enc, err.Error())
	}
	if d := sameState(st, got); d != "" {
		t.Fatalf("%s: round trip differs (%s)\n%s", where, d, enc)
	}
	if again := Encode(got); again != enc {
		t.Fatalf("%s: encoding not stable\n%s\n%s", where, enc, again)
	}
	return enc
}

// Every state of every golden vector scenario (each step, so the final one
// too) survives Encode/Decode exactly.
func TestCodecScenarios(t *testing.T) {
	for _, sc := range vScenarios {
		st := NewState(sc.t0)
		st.SeasonStart = sc.seasonStart
		st.Season = sc.season
		st.Born = sc.born
		st.Wallet = sc.wallet
		st.Value = sc.value
		roundTrip(t, sc.name+" start", st)
		for i, a := range sc.acts {
			st, _, _ = apply(st, a)
			roundTrip(t, sc.name+"#"+strconv.Itoa(i), st)
		}
		enc := roundTrip(t, sc.name+" final", st)
		t.Logf("%s: %d cards, %d rigs, %d history: %d bytes (JSON %d)", sc.name, len(st.Cards), len(st.Rigs),
			len(st.History), len(enc), len(st.JSON()))
	}
}

func TestCodecEdges(t *testing.T) {
	// a fresh farm and an empty one
	st := NewState(1767225600000)
	if enc := roundTrip(t, "new", st); enc != "Au,0,mjuohs00,mjuohs00,mjuohs00,0,2,0,0,0,0,mjuohs00,1;/1.0+2;/1.1.0;;" {
		t.Errorf("new farm: %s", enc)
	}
	empty := &State{Cards: map[int]*Card{}, Rigs: [][]int{}, History: []HistoryEntry{}, OffersBought: []string{}}
	if enc := roundTrip(t, "empty", empty); enc != "A0,0,0,0,0,0,0,0,0,0,0,0,0;;;;" {
		t.Errorf("empty: %s", enc)
	}
	// rigs without slots, empty rigs, ids out of order, a dangling id
	st.Rigs = [][]int{{}, {0, 0}, {5, 3, 4, 0, 9}, {}, {7}}
	st.Cards = map[int]*Card{3: {T: 2}, 4: {T: 2}, 5: {T: 2, OC: 3}, 7: {T: 16, OC: 9, RGB: true}, 8: {T: 16, OC: 9, RGB: true}, 100: {T: 1}}
	roundTrip(t, "odd rigs", st)

	// edge floats in every float field
	floats := []float64{0, math.Copysign(0, -1), 1, -1, 0.1, -0.1, 1e-300, 5e-324, -5e-324, math.MaxFloat64, -math.MaxFloat64,
		math.Inf(1), math.Inf(-1), math.NaN(), 9007199254740991, 9007199254740992, -9007199254740991, -9007199254740992,
		9007199254740993, 1e21, 123456.789, 3300000, 2.5e15}
	for i, x := range floats {
		st := NewState(int64(i) - 5)
		st.Wallet, st.Pool, st.Mined, st.Value, st.SpentElec = x, -x, x, x/3, x*7
		st.Last, st.LastClaim = math.MinInt64, math.MaxInt64
		st.History = []HistoryEntry{{Season: 1, Value: x, Mined: -x, Badge: "Pearl", Room: 4, Event: "wind"},
			{Season: -2, Value: 0, Mined: 0, Badge: "", Room: 0, Event: ""}}
		st.OffersBought = []string{"12:0", "12:2", ""}
		roundTrip(t, "float "+strconv.Itoa(i), st)
	}

	// a 14-rig Arctic Hall farm, 112 cards, mixed runs
	ar := NewState(1767225600000 + 20*Day)
	ar.Room = 5
	ar.Watch = 2
	ar.Rigs = [][]int{}
	ar.Cards = map[int]*Card{}
	id := 2
	for r := 0; r < 14; r++ {
		rig := make([]int, 8)
		for k := 0; k < 8; k++ {
			if r == 3 && k >= 6 {
				continue // two empty slots
			}
			c := &Card{T: 9 + r%7, OC: r % 4, RGB: r%3 == 0}
			if k == 5 {
				c.OC++ // break the run
			}
			ar.Cards[id] = c
			rig[k] = id
			id++
		}
		ar.Rigs = append(ar.Rigs, rig)
	}
	ar.NextID = id
	ar.Wallet, ar.Value, ar.Mined, ar.SpentElec = 1234567.891, 98765432.1, 55555.5, 777.25
	ar.History = []HistoryEntry{{1, 4200000, 1000, "Sapphire", 4, ""}, {2, 5300000, 2000, "Diamond", 5, ""}}
	enc := roundTrip(t, "arctic", ar)
	t.Logf("arctic 14 rigs, %d cards: %d bytes (JSON %d)", len(ar.Cards), len(enc), len(ar.JSON()))
}

func TestCodecRejects(t *testing.T) {
	good := Encode(NewState(1767225600000))
	bad := []string{"", "B" + good[1:], good + "x", good[:len(good)-1] + "/", good[:5],
		strings.Replace(good, ",", ";", 1), strings.Replace(good, "/1.0+2", "/1.0+", 1),
		strings.Replace(good, "/1.1.0", "/1.1", 1), strings.Replace(good, "Au", "AU", 1),
		strings.Replace(good, "Au", "A~", 1), strings.Replace(good, "Au", "A"+strings.Repeat("1", 14), 1)}
	for _, s := range bad {
		if _, err := Decode(s); err == nil {
			t.Errorf("decoded %q", s)
		}
	}
	defer func() {
		if recover() == nil {
			t.Errorf("encoded a string with a separator")
		}
	}()
	st := NewState(0)
	st.OffersBought = []string{"1;2"}
	Encode(st)
}
