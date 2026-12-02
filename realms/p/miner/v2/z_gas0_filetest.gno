// Gas baseline for z_gas_filetest.gno: the same 80-card data-center farm is
// built, but no day is replayed. The difference between the two files is the
// cost of one daily replay.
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

func main() {
	st := farm()
	println(len(st.Cards), st.NextID)
}

// Output:
// 80 81

// Gas:
// 1885380
