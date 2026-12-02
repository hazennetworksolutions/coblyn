// Gas of one daily Collect for an 80-card data-center farm: 24 hourly settle
// steps spread over 10 logged actions, then the claim at block time. Compare
// with z_gas0_filetest.gno (same farm, nothing replayed): the difference is
// the replay: 10900592 - 1887405 = 9013187 gas (2026-11-23, gno v1.8.0, coblyn path;
// 8910504 on v1.7.0, 18225652 before the gas work of 2026-11-16). Persisting the state in the
// realm is not included.
package main

import (
	miner "gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

// farm: season 1, day 15 + 5 h, Data Center, 10 full rigs, 48 h watch,
// 6 distinct (model, overclock) groups.
func farm() *miner.State {
	const s0 = int64(1767225600000)
	now := s0 + 15*miner.Day + 5*miner.Hour
	st := miner.NewState(now)
	st.SeasonStart = s0
	st.Born = s0
	st.Room = 4
	st.Watch = 2
	st.Wallet = 400000
	st.Value = 4000000
	st.Cards = map[int]*miner.Card{}
	st.Rigs = [][]int{}
	type spec struct {
		t, oc int
		rgb   bool
	}
	plan := []spec{{12, 1, false}, {12, 1, false}, {12, 1, false}, {12, 1, false}, {11, 2, false}, {11, 2, false},
		{8, 3, false}, {10, 0, false}, {12, 0, true}, {7, 1, false}}
	id := 1
	for _, p := range plan {
		rig := make([]int, 8)
		for k := 0; k < 8; k++ {
			st.Cards[id] = &miner.Card{T: p.t, OC: p.oc, RGB: p.rgb}
			rig[k] = id
			id++
		}
		st.Rigs = append(st.Rigs, rig)
	}
	st.NextID = id
	return st
}

func check(what string, err error) {
	if err != nil {
		println(what, err.Error())
	}
}

func main() {
	st := farm()
	t0 := st.Last
	h := miner.Hour
	_, err := st.SellCard(80, t0+1*h+17)
	check("sell", err)
	_, err = st.BuyOffer(0, t0+2*h+5)
	check("offer", err)
	_, err = st.Overclock(57, t0+4*h+1)
	check("overclock", err)
	_, err = st.OCMany([]int{65, 66, 67, 68, 69, 70, 71, 72}, t0+6*h+30)
	check("ocMany", err)
	_, err = st.RigSwap(9, 12, t0+9*h+12, false)
	check("rigSwap", err)
	_, err = st.SellCard(1, t0+11*h+3)
	check("sell", err)
	_, err = st.BuyCard(12, t0+12*h+9, true)
	check("buy", err)
	_, err = st.OCMany([]int{33, 34, 35, 36, 37, 38, 39, 40}, t0+15*h+44)
	check("ocMany", err)
	_, err = st.Overclock(2, t0+18*h+2)
	check("overclock", err)
	st.Settle(t0 + 21*h)
	got := st.Claim(t0 + 24*h)
	println(len(st.Cards), st.NextID, got > 0, st.Wallet > 0)
}

// Output:
// 80 91 true true

// Gas:
// 10898567
