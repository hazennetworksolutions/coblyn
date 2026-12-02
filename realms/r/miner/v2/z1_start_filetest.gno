// PKGPATH: gno.land/r/test/minerstart
// Baseline for z2: opens season 1, nobody joins.
package minerstart

import (
	"testing"
	"time"

	miner "gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(address("g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06")))
	miner.Start(cross(cur), time.Now().UnixMilli())
	println(miner.Season())
}

// Output:
// {"start":1234567890000,"season":1,"seasonStart":1234567890000,"seasonEnd":1236987090000,"day":1,"players":0,"rules":2,"halted":false,"haltReason":"","successor":""}

// Gas:
// 1715084
