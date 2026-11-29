//! Exact decimals, as many digits as the page allows, summed without rounding.
use std::cmp::Ordering;

#[derive(Clone, Debug)]
pub struct Dec {
    d: Vec<u8>, // big endian digits, point removed, leading zeros stripped
    scale: usize,
}

fn strip(v: &mut Vec<u8>) {
    let n = v.iter().take_while(|&&x| x == 0).count();
    v.drain(..n);
}

impl Dec {
    pub fn zero() -> Dec {
        Dec { d: Vec::new(), scale: 0 }
    }
    /// `^(0\.[0-9]*[1-9]|[1-9][0-9]*(\.[0-9]*[1-9])?)$` (no trailing zero), at most `max_digits` digits (the point not counted).
    pub fn parse(s: &str, max_digits: usize) -> Option<Dec> {
        let (i, f) = match s.split_once('.') {
            Some((i, f)) => (i, Some(f)),
            None => (s, None),
        };
        let digits = |t: &str| !t.is_empty() && t.bytes().all(|c| c.is_ascii_digit());
        if !digits(i) {
            return None;
        }
        if i == "0" {
            let f = f?;
            if !digits(f) || f.ends_with('0') {
                return None;
            }
        } else {
            if i.starts_with('0') {
                return None;
            }
            if let Some(f) = f {
                if !digits(f) || f.ends_with('0') {
                    return None;
                }
            }
        }
        let f = f.unwrap_or("");
        if i.len() + f.len() > max_digits {
            return None;
        }
        let mut d: Vec<u8> = i.bytes().chain(f.bytes()).map(|c| c - b'0').collect();
        strip(&mut d);
        Some(Dec { d, scale: f.len() })
    }
    fn at(&self, s: usize) -> Vec<u8> {
        let mut v = self.d.clone();
        v.extend(std::iter::repeat(0).take(s.saturating_sub(self.scale)));
        v
    }
    pub fn add(&self, o: &Dec) -> Dec {
        let s = self.scale.max(o.scale);
        let (a, b) = (self.at(s), o.at(s));
        let mut out = Vec::with_capacity(a.len().max(b.len()) + 1);
        let (mut ia, mut ib) = (a.iter().rev(), b.iter().rev());
        let mut carry = 0u8;
        loop {
            let (x, y) = (ia.next(), ib.next());
            if x.is_none() && y.is_none() {
                break;
            }
            let t = x.copied().unwrap_or(0) + y.copied().unwrap_or(0) + carry;
            out.push(t % 10);
            carry = t / 10;
        }
        if carry > 0 {
            out.push(carry);
        }
        out.reverse();
        strip(&mut out);
        Dec { d: out, scale: s }
    }
    pub fn cmp(&self, o: &Dec) -> Ordering {
        let s = self.scale.max(o.scale);
        let (mut a, mut b) = (self.at(s), o.at(s));
        strip(&mut a);
        strip(&mut b);
        a.len().cmp(&b.len()).then_with(|| a.cmp(&b))
    }
}
