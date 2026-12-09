// PKGPATH: gno.land/r/test/rejectother
// Rejected: a log only ever touches the signer's own farm. Collect takes no address; bob's log
// that names card 1 acts on bob's card 1, and alice's farm is the same before and after.
package rejectother

import (
	"strconv"
	"testing"
	"time"

	miner "gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

const admin = address("g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06")

var (
	alice = address("g1v9kxjcm9ta047h6lta047h6lta047h6l43dqc5")
	bob   = address("g1vfhkyh6lta047h6lta047h6lta047h6l03vdhu")
)

// open starts season 1 now and lets alice join; an hour then passes.
func open(cur realm) int64 {
	testing.SetRealm(testing.NewUserRealm(admin))
	miner.Start(cross(cur), time.Now().UnixMilli())
	testing.SetRealm(testing.NewUserRealm(alice))
	miner.Join(cross(cur))
	j := time.Now().UnixMilli()
	testing.SkipHeights(720)
	return j
}
func main(cur realm) {
	j := open(cur)
	before := miner.State(alice)
	testing.SetRealm(testing.NewUserRealm(bob))
	miner.Join(cross(cur))
	testing.SkipHeights(10)
	testing.SetRealm(testing.NewUserRealm(bob))
	println(miner.Collect(cross(cur), strconv.FormatInt(j+3600000+1000, 10)+"|s|1"))
	println(miner.State(alice) == before)
}

// Output:
// {"applied":1,"skipped":[],"season":1,"projection":0}
// true
