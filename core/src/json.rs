//! Strict canonical JSON as the page's bytes section states it (no null). The parser takes canonical bytes only,
//! so what it accepts is its own output again. Nesting is bounded while it reads, so no input can overflow the stack.

#[derive(Clone, Debug, PartialEq)]
pub enum V {
    Bool(bool),
    Num(i64),
    Str(String),
    Arr(Vec<V>),
    Obj(Vec<(String, V)>),
}

impl V {
    pub fn get(&self, k: &str) -> Option<&V> {
        match self {
            V::Obj(o) => o.iter().find(|(a, _)| a == k).map(|(_, v)| v),
            _ => None,
        }
    }
    pub fn as_str(&self) -> Option<&str> {
        match self {
            V::Str(s) => Some(s),
            _ => None,
        }
    }
}

/// `max_levels`: the most `{` or `[` open at once.
pub fn parse(b: &[u8], max_levels: usize) -> Option<V> {
    let mut p = P { b, i: 0, max: max_levels };
    let v = p.value(0)?;
    if p.i == b.len() {
        Some(v)
    } else {
        None
    }
}

struct P<'a> {
    b: &'a [u8],
    i: usize,
    max: usize,
}

impl<'a> P<'a> {
    fn peek(&self) -> Option<u8> {
        self.b.get(self.i).copied()
    }
    fn eat(&mut self, c: u8) -> Option<()> {
        if self.peek() == Some(c) {
            self.i += 1;
            Some(())
        } else {
            None
        }
    }
    fn lit(&mut self, w: &[u8]) -> Option<()> {
        if self.b.get(self.i..self.i + w.len())? == w {
            self.i += w.len();
            Some(())
        } else {
            None
        }
    }
    fn value(&mut self, level: usize) -> Option<V> {
        match self.peek()? {
            b'{' => {
                let lv = level + 1;
                if lv > self.max {
                    return None;
                }
                self.i += 1;
                let mut o: Vec<(String, V)> = Vec::new();
                if self.peek() == Some(b'}') {
                    self.i += 1;
                    return Some(V::Obj(o));
                }
                loop {
                    let k = self.string()?;
                    self.eat(b':')?;
                    let v = self.value(lv)?;
                    if let Some((pk, _)) = o.last() {
                        if pk.as_bytes() >= k.as_bytes() {
                            return None; // not ascending, or written twice
                        }
                    }
                    o.push((k, v));
                    match self.peek()? {
                        b',' => self.i += 1,
                        b'}' => {
                            self.i += 1;
                            return Some(V::Obj(o));
                        }
                        _ => return None,
                    }
                }
            }
            b'[' => {
                let lv = level + 1;
                if lv > self.max {
                    return None;
                }
                self.i += 1;
                let mut a = Vec::new();
                if self.peek() == Some(b']') {
                    self.i += 1;
                    return Some(V::Arr(a));
                }
                loop {
                    a.push(self.value(lv)?);
                    match self.peek()? {
                        b',' => self.i += 1,
                        b']' => {
                            self.i += 1;
                            return Some(V::Arr(a));
                        }
                        _ => return None,
                    }
                }
            }
            b'"' => Some(V::Str(self.string()?)),
            b't' => self.lit(b"true").map(|_| V::Bool(true)),
            b'f' => self.lit(b"false").map(|_| V::Bool(false)),
            b'-' | b'0'..=b'9' => {
                let neg = self.peek() == Some(b'-');
                if neg {
                    self.i += 1;
                }
                let start = self.i;
                while matches!(self.peek(), Some(b'0'..=b'9')) {
                    self.i += 1;
                }
                let ds = self.b.get(start..self.i)?;
                if ds.is_empty() || ds.len() > 16 || (ds[0] == b'0' && (ds.len() > 1 || neg)) {
                    return None;
                }
                let n: i64 = std::str::from_utf8(ds).ok()?.parse().ok()?;
                if n > 9007199254740991 {
                    return None;
                }
                Some(V::Num(if neg { -n } else { n }))
            }
            _ => None, // any other number form and anything else is not canonical
        }
    }
    fn string(&mut self) -> Option<String> {
        self.eat(b'"')?;
        let mut out = String::new();
        loop {
            let start = self.i;
            while let Some(c) = self.peek() {
                if c == b'"' || c == b'\\' || c < 0x20 {
                    break;
                }
                self.i += 1;
            }
            out.push_str(std::str::from_utf8(self.b.get(start..self.i)?).ok()?);
            match self.peek()? {
                b'"' => {
                    self.i += 1;
                    return Some(out);
                }
                b'\\' => {
                    self.i += 1;
                    let e = self.peek()?;
                    self.i += 1;
                    match e {
                        b'"' => out.push('"'),
                        b'\\' => out.push('\\'),
                        b'b' => out.push('\u{8}'),
                        b't' => out.push('\t'),
                        b'n' => out.push('\n'),
                        b'f' => out.push('\u{c}'),
                        b'r' => out.push('\r'),
                        b'u' => {
                            self.lit(b"00")?;
                            let h = |c: u8| match c {
                                b'0'..=b'9' => Some(c - b'0'),
                                b'a'..=b'f' => Some(c - b'a' + 10),
                                _ => None,
                            };
                            let hi = h(self.peek()?)?;
                            self.i += 1;
                            let lo = h(self.peek()?)?;
                            self.i += 1;
                            let v = hi * 16 + lo;
                            if v >= 0x20 || matches!(v, 8 | 9 | 10 | 12 | 13) {
                                return None; // only the long form of a control with no short one
                            }
                            out.push(v as char);
                        }
                        _ => return None,
                    }
                }
                _ => return None, // a raw control character
            }
        }
    }
}

/// The canonical bytes of a value.
pub fn canon(v: &V, out: &mut Vec<u8>) {
    match v {
        V::Bool(b) => out.extend_from_slice(if *b { b"true" } else { b"false" }),
        V::Num(n) => out.extend_from_slice(n.to_string().as_bytes()),
        V::Str(s) => canon_str(s, out),
        V::Arr(a) => {
            out.push(b'[');
            for (i, x) in a.iter().enumerate() {
                if i > 0 {
                    out.push(b',');
                }
                canon(x, out);
            }
            out.push(b']');
        }
        V::Obj(o) => {
            out.push(b'{');
            for (i, (k, x)) in o.iter().enumerate() {
                if i > 0 {
                    out.push(b',');
                }
                canon_str(k, out);
                out.push(b':');
                canon(x, out);
            }
            out.push(b'}');
        }
    }
}

fn canon_str(s: &str, out: &mut Vec<u8>) {
    out.push(b'"');
    for c in s.chars() {
        match c {
            '"' => out.extend_from_slice(b"\\\""),
            '\\' => out.extend_from_slice(b"\\\\"),
            '\u{8}' => out.extend_from_slice(b"\\b"),
            '\t' => out.extend_from_slice(b"\\t"),
            '\n' => out.extend_from_slice(b"\\n"),
            '\u{c}' => out.extend_from_slice(b"\\f"),
            '\r' => out.extend_from_slice(b"\\r"),
            c if (c as u32) < 0x20 => out.extend_from_slice(format!("\\u00{:02x}", c as u32).as_bytes()),
            c => {
                let mut b = [0u8; 4];
                out.extend_from_slice(c.encode_utf8(&mut b).as_bytes());
            }
        }
    }
    out.push(b'"');
}
