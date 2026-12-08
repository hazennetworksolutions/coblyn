package miner

// Boundary and property tests of the log parser, the season clock and the
// read helpers. None of them crosses into the realm: they call the
// unexported functions directly, so they are cheap.

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"

	eco "gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

// panicOf runs f and returns its panic message, "" if it did not panic.
func panicOf(f func()) (msg string) {
	defer func() {
		if r := recover(); r != nil {
			if s, ok := r.(string); ok {
				msg = s
			} else {
				msg = "non-string panic"
			}
		}
	}()
	f()
	return ""
}

// fillLine returns a well-formed rigSwap line of exactly n bytes (9..39):
// ts 1 and the args 1,1,1, zero-padded to the wanted width.
func fillLine(n int) string {
	a := n - 8 // ts digits
	if a > 15 {
		a = 15
	}
	rest := n - 6 - a // digits of the first two args
	b := rest - 1
	if b > 9 {
		b = 9
	}
	pad := func(w int) string { return strings.Repeat("0", w-1) + "1" }
	return pad(a) + "|w|" + pad(b) + "," + pad(rest-b) + ",1"
}

// logOfBytes builds a well-formed log of exactly n bytes (10,018 <= n <=
// 20,018): one ocMany line with 1000 nine-digit ids, then rigSwap lines.
func logOfBytes(n int) string {
	ids := make([]string, MaxCardIDs)
	for i := range ids {
		ids[i] = "000000001"
	}
	var b strings.Builder
	b.WriteString("000000000000001|C|" + strings.Join(ids, ";"))
	rem := n - b.Len()
	for rem > 0 {
		l := rem - 1 // the newline
		if l > 39 {
			l = 39
		}
		if rem-1-l > 0 && rem-1-l < 10 { // keep room for one more line
			l = rem - 1 - 10
		}
		b.WriteString("\n" + fillLine(l))
		rem -= l + 1
	}
	return b.String()
}

// A log of exactly MaxLogBytes is parsed; one byte more aborts before any
// line is read.
func TestLogBytesEdge(t *testing.T) {
	now := S + D
	l := logOfBytes(MaxLogBytes)
	uassert.Equal(t, MaxLogBytes, len(l))
	acts := parseLog(l, 0, now)
	uassert.Equal(t, MaxCardIDs, len(acts[0].ids))
	uassert.Equal(t, strings.Count(l, "\n")+1, len(acts))
	l = logOfBytes(MaxLogBytes + 1)
	uassert.Equal(t, MaxLogBytes+1, len(l))
	uassert.Equal(t, "log too long: at most 20000 bytes, Collect more often", panicOf(func() { parseLog(l, 0, now) }))
}

// One C line takes at most MaxCardIDs ids, ranges expanded, however the
// ids are written.
func TestCardIDsPerLineEdge(t *testing.T) {
	now := S + D
	listed := strings.TrimSuffix(strings.Repeat("7;", MaxCardIDs), ";")
	for _, ok := range []string{listed, "1;2-1000", "1-999;5", "1-1000"} {
		acts := parseLog("10|C|"+ok, 0, now)
		uassert.Equal(t, MaxCardIDs, len(acts[0].ids), ok[:minInt(len(ok), 20)])
	}
	for _, over := range []string{listed + ";7", "1;2-1001", "1-999;5;6", "1-1001", "1-500;501-1001"} {
		uassert.Equal(t, "log entry 0: too many card ids: at most 1000", panicOf(func() { parseLog("10|C|"+over, 0, now) }),
			over[:minInt(len(over), 20)])
	}
}

// The whole log takes at most MaxLogCardIDs ids; the line that crosses the
// limit is named. Empty C lines count nothing.
func TestCardIDsPerLogEdge(t *testing.T) {
	now := S + D
	ok := "10|C|1-1000\n11|C|\n12|C|1-999\n13|C|4"
	acts := parseLog(ok, 0, now)
	uassert.Equal(t, 4, len(acts))
	n := 0
	for _, a := range acts {
		n += len(a.ids)
	}
	uassert.Equal(t, MaxLogCardIDs, n)
	uassert.Equal(t, "", panicOf(func() { parseLog(ok+"\n14|C|", 0, now) }))
	uassert.Equal(t, "log entry 4: too many card ids in one log: at most 2000, Collect more often",
		panicOf(func() { parseLog(ok+"\n14|C|5", 0, now) }))
}

// One trailing newline adds no action; a second one, or a CR LF line end,
// aborts.
func TestTrailingNewlineAddsNothing(t *testing.T) {
	now := S + D
	l := "10|r|\n11|s|3\n12|C|1;2"
	a := parseLog(l, 0, now)
	b := parseLog(l+"\n", 0, now)
	uassert.Equal(t, 3, len(a))
	uassert.Equal(t, len(a), len(b))
	uassert.Equal(t, intsJoin(a[2].ids), intsJoin(b[2].ids))
	uassert.Equal(t, "log entry 3: want ts|op|args", panicOf(func() { parseLog(l+"\n\n", 0, now) }))
	uassert.Equal(t, "log entry 0: this op takes no arguments", panicOf(func() { parseLog("10|r|\r\n11|r|", 0, now) }))
	uassert.Equal(t, "log entry 0: arguments must be integers", panicOf(func() { parseLog("10|s|3\r\n", 0, now) }))
	uassert.Equal(t, "log entry 0: card ids must be integers", panicOf(func() { parseLog("10|C|3\r\n", 0, now) }))
}

// Timestamps: at most 15 digits, leading zeros allowed; up to MaxAhead past
// block time they are replayed at block time, one ms more aborts.
func TestTimestampDigits(t *testing.T) {
	now := S + D
	acts := parseLog("00"+i64(now)+"|r|\n"+i64(now+MaxAhead)+"|u|", 0, now)
	uassert.Equal(t, now, acts[0].ts)
	uassert.Equal(t, now, acts[1].ts) // clamped
	uassert.Equal(t, now+MaxAhead, acts[1].raw)
	uassert.Equal(t, "", acts[1].err)
	// 13 digits and 2 leading zeros are 15 digits (above); 3 zeros are 16
	uassert.Equal(t, "log entry 0: timestamp must be an integer (ms)", panicOf(func() { parseLog("000"+i64(now)+"|r|", 0, now) }))
	uassert.Equal(t, "log entry 0: timestamp is in the future", panicOf(func() { parseLog(i64(now+MaxAhead+1)+"|r|", 0, now) }))
	// ts 0 is well-formed, and before any Collect
	acts = parseLog("0|r|", 0, now)
	uassert.Equal(t, ErrBeforeCollect, acts[0].err)
}

// parseLog marks lines to skip without aborting, with the rules in order:
// before the last Collect, too old, out of order. prev only moves on a line
// it accepts.
func TestParseLogSkipMarks(t *testing.T) {
	now := S + 10*D
	after := now - 4*D // last Collect more than MaxBackdate ago
	old := now - MaxBackdate
	cases := []struct {
		ts   int64
		want string
	}{
		{after, ErrBeforeCollect},     // exactly at the last Collect
		{after - 1, ErrBeforeCollect}, // and too old as well: this message wins
		{after + 1, ErrTooOld},
		{old - 1, ErrTooOld},
		{old - 2, ErrTooOld}, // earlier than the line before: still "Too old"
		{old, ""},
		{old, ""}, // equal timestamps are in order
		{now - H, ""},
		{now - 2*H, ErrOutOfOrder},
		{now - 90*60000, ErrOutOfOrder}, // compared with now-H, not with the skipped line
		{now - H + 1, ""},
		{now + MaxAhead, ""},
		{now - 1, ErrOutOfOrder}, // the clamped line before moved prev to block time
		{now + 1, ""},
	}
	lines := []string{}
	for _, c := range cases {
		lines = append(lines, line(c.ts, "r|"))
	}
	acts := parseLog(strings.Join(lines, "\n"), after, now)
	uassert.Equal(t, len(cases), len(acts))
	for i, c := range cases {
		a := acts[i]
		where := "line " + strconv.Itoa(i)
		uassert.Equal(t, c.want, a.err, where)
		uassert.Equal(t, i, a.line, where)
		uassert.Equal(t, c.ts, a.raw, where)
		if c.ts > now {
			uassert.Equal(t, now, a.ts, where)
		} else {
			uassert.Equal(t, c.ts, a.ts, where)
		}
		uassert.Equal(t, byte('r'), a.op, where)
	}
}

// Every abort names the 0-based index of the bad line, wherever it is.
func TestBadLineIndex(t *testing.T) {
	now := S + D
	good := []string{line(now-5, "r|"), line(now-4, "s|2"), line(now-3, "C|1-3"), line(now-2, "b|1,0")}
	for _, c := range []struct{ bad, want string }{
		{line(now+MaxAhead+1, "r|"), "timestamp is in the future"},
		{line(now, "z|"), "unknown op"},
		{line(now, "K|"), "claims cannot be logged"},
		{line(now, "s|a"), "arguments must be integers"},
		{line(now, "w|1,2"), "want 3 comma separated integers"},
		{line(now, "b|1,2"), "rgb must be 0 or 1"},
		{line(now, "C|3-1"), "a card id range must ascend"},
		{line(now, "m|x"), "this op takes no arguments"},
		{"x" + line(now, "r|"), "timestamp must be an integer"},
	} {
		for pos := 0; pos <= len(good); pos++ {
			ls := append([]string{}, good[:pos]...)
			ls = append(ls, c.bad)
			ls = append(ls, good[pos:]...)
			got := panicOf(func() { parseLog(strings.Join(ls, "\n"), 0, now) })
			uassert.Equal(t, "log entry "+strconv.Itoa(pos)+": "+c.want, got[:minInt(len(got), len("log entry 0: ")+len(c.want))], c.bad)
		}
	}
}

func TestReadUintEdges(t *testing.T) {
	cases := []struct {
		s      string
		i      int
		v, end int
	}{
		{"123456789", 0, 123456789, 9},    // 9 digits: the most
		{"1234567890", 0, 0, 0},           // 10 digits: not an integer
		{"12345678901234", 0, 0, 0},       // and nothing beyond is read as a number
		{"000000007,1", 0, 7, 9},          // leading zeros count as digits
		{"0000000007", 0, 0, 0},           // so ten of them is too long
		{"x|42,", 2, 42, 4},               // starts at i, stops at a non-digit
		{"", 0, 0, 0},                     // nothing to read
		{"5", 1, 0, 1},                    // at the end
		{"999999999", 0, 999999999, 9},    // the largest value
		{"18446744073709551617", 0, 0, 0}, // no overflow: refused before
	}
	for _, c := range cases {
		v, end := readUint(c.s, c.i, len(c.s))
		uassert.Equal(t, c.v, v, c.s)
		uassert.Equal(t, c.end, end, c.s)
	}
	// n bounds the read: digits past n are not looked at
	v, end := readUint("12345", 0, 3)
	uassert.Equal(t, 123, v)
	uassert.Equal(t, 3, end)
}

// jsonStr escapes quotes, backslashes and every control character below
// 0x20 as \u00XX (lower-case hex); everything else, UTF-8 included, passes
// through byte for byte.
func TestJsonStrEscapesEveryControlChar(t *testing.T) {
	const hexd = "0123456789abcdef"
	for c := 0; c < 0x20; c++ {
		want := `"x\u00` + string(hexd[c>>4]) + string(hexd[c&15]) + `y"`
		uassert.Equal(t, want, jsonStr("x"+string(rune(c))+"y"), strconv.Itoa(c))
	}
	uassert.Equal(t, `"\"\\\"\\"`, jsonStr(`"\"\`))
	uassert.Equal(t, `""`, jsonStr(""))
	uassert.Equal(t, "\" ~\x7f\"", jsonStr(" ~\x7f"))
	uassert.Equal(t, `"Çınar ⛏ 名"`, jsonStr("Çınar ⛏ 名"))
	uassert.Equal(t, `"</script>"`, jsonStr("</script>"))
	// every skip message the realm reports is plain text
	for _, m := range []string{ErrBeforeCollect, ErrOutOfOrder, ErrTooOld, ErrAfterSeason, ErrSeasonEnded,
		eco.ErrNoSlot.Error(), eco.ErrNoOCGain.Error()} {
		uassert.Equal(t, `"`+m+`"`, jsonStr(m))
	}
}

// Season(): day 1 from the first ms of a season, day 28 up to its last ms,
// the next season at its end.
func TestSeasonClockDays(t *testing.T) {
	open()
	E := S + 28*D
	cases := []struct {
		t           int64
		season, day int
		ss          int64
	}{
		{S - 1, 0, 0, 0},
		{S, 1, 1, S},
		{S + D - 1, 1, 1, S},
		{S + D, 1, 2, S},
		{E - D, 1, 28, S},
		{E - 1, 1, 28, S},
		{E, 2, 1, E},
		{E + 27*D + D - 1, 2, 28, E},
		{S + 100*28*D, 101, 1, S + 100*28*D},
	}
	for _, c := range cases {
		at(c.t)
		var se int64
		if c.season > 0 {
			se = c.ss + 28*D
		}
		want := `"season":` + strconv.Itoa(c.season) + `,"seasonStart":` + i64(c.ss) + `,"seasonEnd":` + i64(se) +
			`,"day":` + strconv.Itoa(c.day) + `,`
		uassert.True(t, strings.Contains(Season(), want), i64(c.t-S)+": "+Season())
	}
}

// seasonAt, seasonStartOf, seasonEndOf and ended agree with each other for
// any time.
func TestSeasonMathConsistency(t *testing.T) {
	open()
	uassert.Equal(t, 0, seasonAt(S-1))
	uassert.Equal(t, 0, seasonAt(0))
	r := uint64(88172645463325252)
	for i := 0; i < 400; i++ {
		r ^= r << 13
		r ^= r >> 7
		r ^= r << 17
		tm := S + int64(r%uint64(3000*D))
		if i%4 == 0 { // near a season boundary
			tm = S + int64(r%50+1)*28*D + int64(r%3) - 1
		}
		n := seasonAt(tm)
		where := i64(tm)
		uassert.True(t, n >= 1, where)
		uassert.True(t, seasonStartOf(n) <= tm && tm < seasonEndOf(n), where)
		uassert.Equal(t, seasonStartOf(n+1), seasonEndOf(n), where)
		uassert.Equal(t, n, seasonAt(seasonStartOf(n)), where)
		uassert.Equal(t, n, seasonAt(seasonEndOf(n)-1), where)
		uassert.False(t, ended(n, tm), where)
		uassert.True(t, ended(n-1, tm), where)
		uassert.True(t, ended(n, seasonEndOf(n)), where)
		uassert.False(t, ended(n+1, tm), where)
	}
	uassert.False(t, ended(1<<40, S+D)) // no overflow for a huge season
}

// Season keys sort like the season numbers, so the avl tree walks seasons
// in order.
func TestSeasonKeyOrder(t *testing.T) {
	ns := []int{1, 2, 9, 10, 11, 99, 100, 101, 999, 1000, 123456, 1 << 30, 999999999999999}
	for i, a := range ns {
		uassert.Equal(t, 15, len(seasonKey(a)))
		for _, b := range ns[i+1:] {
			uassert.True(t, seasonKey(a) < seasonKey(b), strconv.Itoa(a)+" < "+strconv.Itoa(b))
		}
	}
	uassert.Equal(t, "000000000000042", seasonKey(42))
	uassert.Equal(t, "000000000000000", pad15(0))
	open()
	for _, n := range []int{12, 3, 100, 1, 25} {
		rec(n)
	}
	got := []string{}
	seasons.Iterate("", "", func(k string, _ any) bool {
		got = append(got, strings.TrimLeft(k, "0"))
		return false
	})
	uassert.Equal(t, "1,3,12,25,100", strings.Join(got, ","))
}

// The badge names the realm reports follow the thresholds: a result exactly
// at a threshold earns it, one less earns the one below.
func TestBadgeNameMatchesRankBadge(t *testing.T) {
	uassert.Equal(t, "", badgeName(-1))
	uassert.Equal(t, "", badgeName(eco.RankBadge(0)))
	for i, b := range eco.Badges {
		m := int64(b.Min)
		uassert.Equal(t, b.Name, badgeName(eco.RankBadge(m)), b.Name)
		below := ""
		if i > 0 {
			below = eco.Badges[i-1].Name
		}
		uassert.Equal(t, below, badgeName(eco.RankBadge(m-1)), b.Name)
	}
	uassert.Equal(t, "Copper", badgeName(eco.CopperIdx))
	uassert.Equal(t, "Diamond", badgeName(eco.DiamondIdx))
}

// SeasonResult's "ended" turns true at the season end, to the ms, and
// reading it stores nothing.
func TestSeasonResultEndedAtEnd(t *testing.T) {
	open()
	E := S + 28*D
	at(E - 1)
	uassert.True(t, strings.Contains(SeasonResult(1), `"ended":false,`))
	uassert.True(t, strings.Contains(SeasonResult(2), `"ended":false,`))
	at(E)
	uassert.True(t, strings.Contains(SeasonResult(1), `"ended":true,`))
	uassert.True(t, strings.Contains(SeasonResult(2), `"ended":false,`))
	at(E + 28*D)
	uassert.True(t, strings.Contains(SeasonResult(2), `"ended":true,`))
	uassert.Equal(t, 0, seasons.Size())
}
