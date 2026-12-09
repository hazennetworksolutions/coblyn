// PKGPATH: gno.land/r/test/rejecttoolong
// Rejected: a log of more than 500 moves aborts the whole Collect (also: 20,000 bytes, 2,000 card ids).
package rejecttoolong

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
	log := ""
	for i := 0; i < 501; i++ {
		if i > 0 {
			log += "\n"
		}
		log += strconv.FormatInt(j+1000+int64(i), 10) + "|u|"
	}
	testing.SetRealm(testing.NewUserRealm(alice))
	miner.Collect(cross(cur), log)
}

// Error:
// log too long: at most 500 actions, Collect more often
