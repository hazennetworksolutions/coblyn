// PKGPATH: gno.land/r/test/rejectskipped
// Skipped and reported: a card that does not exist, a move dated before the last Collect, a move out of
// order. The Collect itself goes through and reports each skipped line.
package rejectskipped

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
	t := func(d int64) string { return strconv.FormatInt(j+d, 10) }
	log := t(5000) + "|s|99\n" + t(-1000) + "|r|\n" + t(9000) + "|b|1,0\n" + t(8000) + "|b|1,0"
	testing.SetRealm(testing.NewUserRealm(alice))
	println(miner.Collect(cross(cur), log))
}

// Output:
// {"applied":0,"skipped":[{"i":0,"err":"No such card"},{"i":1,"err":"Before the last Collect"},{"i":2,"err":"Not enough BLK"},{"i":3,"err":"Out of order"}],"season":1,"projection":145}
