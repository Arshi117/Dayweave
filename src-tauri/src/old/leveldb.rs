//! Reads what a web page of the old app kept (Chromium's `localStorage`, a LevelDB folder). Only
//! reads: nothing in the folder is changed, not even its lock. Anything that is not whole is an
//! error and never a shorter answer, except the end of a log that was cut off while it was written,
//! which LevelDB drops as well.
//!
//! The format: github.com/google/leveldb, doc/log_format.md, doc/table_format.md and doc/impl.md.

use std::{
    collections::{BTreeMap, BTreeSet},
    fs, io,
    path::Path,
};

#[derive(Debug, PartialEq)]
pub enum Broken {
    /// Not to be read now, as while the old app is tidying up. Worth another try.
    Busy,
    Damaged,
}
use Broken::Damaged;
type Read<T> = Result<T, Broken>;
const MOST: usize = 256 << 20;

/// The newest value of every key.
pub fn read(folder: &Path) -> Read<BTreeMap<Vec<u8>, Vec<u8>>> {
    let file = |name: &str| fs::read(folder.join(name)).map_err(|_: io::Error| Broken::Busy);
    let current = file("CURRENT")?;
    let name = std::str::from_utf8(&current).ok().and_then(|name| name.strip_suffix('\n')).ok_or(Damaged)?;
    if !name.starts_with("MANIFEST-") || name.contains(['/', '\\']) {
        return Err(Damaged);
    }
    let Live { tables, log, before } = live(&file(name)?)?;
    let mut newest = Newest::default();
    for number in tables {
        // The older name of the same thing.
        table(&file(&format!("{number:06}.ldb")).or_else(|_| file(&format!("{number:06}.sst")))?, &mut newest)?;
    }
    let mut logs: BTreeSet<u64> = BTreeSet::new();
    for entry in fs::read_dir(folder).map_err(|_| Broken::Busy)? {
        let name = entry.map_err(|_| Broken::Busy)?.file_name();
        let number = name.to_str().and_then(|name| name.strip_suffix(".log")).and_then(|name| name.parse::<u64>().ok());
        logs.extend(number.filter(|number| *number >= log || (before != 0 && *number == before)));
    }
    for number in logs {
        for record in records(&file(&format!("{number:06}.log"))?)? {
            batch(&record, &mut newest)?;
        }
    }
    Ok(newest.0.into_iter().filter_map(|(key, (_, value))| Some((key, value?))).collect())
}

#[derive(Default)]
struct Newest(BTreeMap<Vec<u8>, (u64, Option<Vec<u8>>)>);
impl Newest {
    /// `None`: it was deleted then.
    fn take(&mut self, key: &[u8], turn: u64, value: Option<&[u8]>) {
        if self.0.get(key).is_none_or(|(known, _)| turn >= *known) {
            self.0.insert(key.into(), (turn, value.map(<[u8]>::to_vec)));
        }
    }
}

/// A walk through bytes that never leaves them.
struct Bytes<'a>(&'a [u8]);
impl<'a> Bytes<'a> {
    fn take(&mut self, length: usize) -> Read<&'a [u8]> {
        let (head, rest) = self.0.split_at_checked(length).ok_or(Damaged)?;
        self.0 = rest;
        Ok(head)
    }
    fn number<const N: usize>(&mut self) -> Read<u64> {
        let mut all = [0; 8];
        all[..N].copy_from_slice(self.take(N)?);
        Ok(u64::from_le_bytes(all))
    }
    fn varint(&mut self) -> Read<u64> {
        let mut value = 0;
        for shift in (0..64).step_by(7) {
            let byte = self.take(1)?[0];
            value |= u64::from(byte & 0x7f) << shift;
            if byte < 0x80 {
                return Ok(value);
            }
        }
        Err(Damaged)
    }
    fn length(&mut self) -> Read<usize> {
        self.varint()?.try_into().map_err(|_| Damaged)
    }
    fn piece(&mut self) -> Read<&'a [u8]> {
        let length = self.length()?;
        self.take(length)
    }
}

/// CRC-32C, as LevelDB writes it down.
fn sum(parts: [&[u8]; 2]) -> u32 {
    let mut sum = !0u32;
    for byte in parts.into_iter().flatten() {
        sum ^= u32::from(*byte);
        for _ in 0..8 {
            sum = if sum & 1 == 1 { sum >> 1 ^ 0x82f6_3b78 } else { sum >> 1 };
        }
    }
    (!sum).rotate_right(15).wrapping_add(0xa282_ead8)
}

/// The records of a log or a manifest.
fn records(file: &[u8]) -> Read<Vec<Vec<u8>>> {
    let (mut all, mut open) = (vec![], None::<Vec<u8>>);
    let blocks = file.chunks(32_768);
    let last = blocks.len().saturating_sub(1);
    'file: for (at, block) in blocks.enumerate() {
        let mut block = Bytes(block);
        while block.0.len() >= 7 {
            let (check, length, kind) = (block.number::<4>()? as u32, block.number::<2>()? as usize, block.take(1)?);
            // Room made in advance.
            if kind[0] == 0 && length == 0 {
                break;
            }
            let Ok(body) = block.take(length) else {
                // Cut off while it was written, if this is where the file ends.
                if at == last { break 'file } else { return Err(Damaged) }
            };
            if sum([kind, body]) != check {
                return Err(Damaged);
            }
            match (kind[0], &mut open) {
                (1, None) => all.push(body.to_vec()),
                (2, None) => open = Some(body.to_vec()),
                (3, Some(open)) => open.extend(body),
                (4, Some(_)) => {
                    let mut record = open.take().unwrap_or_default();
                    record.extend(body);
                    all.push(record);
                }
                _ => return Err(Damaged),
            }
        }
    }
    Ok(all)
}
/// Some changes that were made in one go.
fn batch(record: &[u8], newest: &mut Newest) -> Read<()> {
    let mut bytes = Bytes(record);
    let (first, count) = (bytes.number::<8>()?, bytes.number::<4>()?);
    for turn in 0..count {
        let turn = first.checked_add(turn).ok_or(Damaged)?;
        match bytes.take(1)?[0] {
            0 => newest.take(bytes.piece()?, turn, None),
            1 => newest.take(bytes.piece()?, turn, Some(bytes.piece()?)),
            _ => return Err(Damaged),
        }
    }
    if bytes.0.is_empty() { Ok(()) } else { Err(Damaged) }
}

struct Live {
    tables: BTreeSet<u64>,
    log: u64,
    before: u64,
}
/// Which files count. Others may still lie there with things that were deleted since.
fn live(manifest: &[u8]) -> Read<Live> {
    let mut live = Live { tables: BTreeSet::new(), log: 0, before: 0 };
    let records = records(manifest)?;
    if records.is_empty() {
        return Err(Damaged);
    }
    for record in records {
        let mut bytes = Bytes(&record);
        let (mut gone, mut new) = (vec![], vec![]);
        while !bytes.0.is_empty() {
            match bytes.varint()? {
                1 => drop(bytes.piece()?),
                2 => live.log = bytes.varint()?,
                3 | 4 => drop(bytes.varint()?),
                5 => {
                    bytes.varint()?;
                    bytes.piece()?;
                }
                6 => {
                    bytes.varint()?;
                    gone.push(bytes.varint()?);
                }
                7 => {
                    bytes.varint()?;
                    new.push(bytes.varint()?);
                    bytes.varint()?;
                    bytes.piece()?;
                    bytes.piece()?;
                }
                9 => live.before = bytes.varint()?,
                _ => return Err(Damaged),
            }
        }
        // A file moved to another level is in both lists.
        live.tables.retain(|number| !gone.contains(number));
        live.tables.extend(new);
    }
    Ok(live)
}

fn table(file: &[u8], newest: &mut Newest) -> Read<()> {
    let foot = file.len().checked_sub(48).ok_or(Damaged)?;
    let mut bytes = Bytes(&file[foot..]);
    if file[file.len() - 8..] != 0xdb47_7524_8b80_fb57_u64.to_le_bytes() {
        return Err(Damaged);
    }
    let _ = (bytes.varint()?, bytes.varint()?);
    let index = block(file, &mut bytes)?;
    entries(&index, |_, handle| {
        entries(&block(file, &mut Bytes(handle))?, |key, value| {
            let (key, tail) = key.split_at(key.len().checked_sub(8).ok_or(Damaged)?);
            let tail = Bytes(tail).number::<8>()?;
            match tail & 0xff {
                0 => newest.take(key, tail >> 8, None),
                1 => newest.take(key, tail >> 8, Some(value)),
                _ => return Err(Damaged),
            }
            Ok(())
        })
    })
}
fn block(file: &[u8], handle: &mut Bytes) -> Read<Vec<u8>> {
    let (at, length) = (handle.length()?, handle.length()?);
    let end = at.checked_add(length).ok_or(Damaged)?;
    let body = file.get(at..end).ok_or(Damaged)?;
    let tail = file.get(end..end.checked_add(5).ok_or(Damaged)?).ok_or(Damaged)?;
    if sum([body, &tail[..1]]) != Bytes(&tail[1..]).number::<4>()? as u32 {
        return Err(Damaged);
    }
    match tail[0] {
        0 => Ok(body.to_vec()),
        1 => unsnap(body),
        _ => Err(Damaged),
    }
}
/// Each key says only in what it differs from the one before.
fn entries(block: &[u8], mut each: impl FnMut(&[u8], &[u8]) -> Read<()>) -> Read<()> {
    let count = Bytes(block.last_chunk::<4>().ok_or(Damaged)?).number::<4>()? as usize;
    let tail = count.checked_add(1).and_then(|count| count.checked_mul(4)).ok_or(Damaged)?;
    let mut bytes = Bytes(&block[..block.len().checked_sub(tail).ok_or(Damaged)?]);
    let mut key = vec![];
    while !bytes.0.is_empty() {
        let (shared, own, value) = (bytes.length()?, bytes.length()?, bytes.length()?);
        if shared > key.len() {
            return Err(Damaged);
        }
        key.truncate(shared);
        key.extend(bytes.take(own)?);
        each(&key, bytes.take(value)?)?;
    }
    Ok(())
}
/// Snappy (github.com/google/snappy, format_description.txt).
fn unsnap(packed: &[u8]) -> Read<Vec<u8>> {
    let mut bytes = Bytes(packed);
    let length = bytes.length()?;
    if length > MOST {
        return Err(Damaged);
    }
    let mut out: Vec<u8> = Vec::with_capacity(length);
    while !bytes.0.is_empty() {
        let tag = usize::from(bytes.take(1)?[0]);
        let (size, back) = match tag & 3 {
            0 => {
                let size = match tag >> 2 {
                    60 => bytes.number::<1>()? as usize,
                    61 => bytes.number::<2>()? as usize,
                    62 => bytes.number::<3>()? as usize,
                    63 => bytes.number::<4>()? as usize,
                    size => size,
                };
                out.extend(bytes.take(size + 1)?);
                continue;
            }
            1 => ((tag >> 2 & 7) + 4, (tag >> 5) << 8 | bytes.number::<1>()? as usize),
            2 => ((tag >> 2) + 1, bytes.number::<2>()? as usize),
            _ => ((tag >> 2) + 1, bytes.number::<4>()? as usize),
        };
        // What is copied can overlap what it makes.
        let from = out.len().checked_sub(back).filter(|_| back > 0).ok_or(Damaged)?;
        if out.len() + size > length {
            return Err(Damaged);
        }
        for at in from..from + size {
            out.push(out[at]);
        }
    }
    if out.len() == length { Ok(out) } else { Err(Damaged) }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Written by Electron, `DAYWEAVE_OLD_STORAGES` names the folders (`;` between): see the DW-034 record.
    #[test]
    #[ignore = "needs profiles made by Electron"]
    fn it_reads_what_chromium_reads() {
        for folder in std::env::var("DAYWEAVE_OLD_STORAGES").unwrap().split(';') {
            let expected: serde_json::Value = serde_json::from_slice(&fs::read(format!("{folder}.json")).unwrap()).unwrap();
            let all = read(&Path::new(folder).join("Local Storage/leveldb")).unwrap();
            let ours: serde_json::Map<_, _> = all
                .iter()
                .filter_map(|(key, value)| {
                    Some((super::super::text(key.strip_prefix(b"_file://\0")?)?, super::super::text(value)?.into()))
                })
                .collect();
            println!("{folder}: {} keys", ours.len());
            assert!(ours == *expected["all"].as_object().unwrap(), "{folder}");
        }
    }

    #[test]
    fn the_sum_is_the_one_leveldb_writes() {
        // CRC-32C of "123456789" is e3069283.
        assert_eq!(sum([b"1234", b"56789"]), 0xe306_9283_u32.rotate_right(15).wrapping_add(0xa282_ead8));
    }
    #[test]
    fn packed_text_comes_out_whole_or_not_at_all() {
        // "ab", then six more by looking two back.
        assert_eq!(unsnap(&[8, 1 << 2, b'a', b'b', (5 << 2) | 2, 2, 0]).unwrap(), b"abababab");
        for bad in [&[8, 1 << 2, b'a', b'b'][..], &[2, 5 << 2, b'a'], &[4, 0, b'a', (2 << 2) | 2, 0, 0], &[4, 0, b'a', (2 << 2) | 2, 9, 0]] {
            assert_eq!(unsnap(bad), Err(Damaged));
        }
    }
    #[test]
    fn a_log_that_was_cut_off_gives_what_was_whole() {
        let record = |body: &[u8]| {
            let mut all = sum([&[1], body]).to_le_bytes().to_vec();
            all.extend((body.len() as u16).to_le_bytes());
            all.push(1);
            all.extend(body);
            all
        };
        let whole = [record(b"one"), record(b"two")].concat();
        assert_eq!(records(&whole).unwrap(), [b"one", b"two"]);
        for cut in 1..record(b"two").len() {
            assert_eq!(records(&whole[..whole.len() - cut]).unwrap(), [b"one"], "{cut}");
        }
        // Damage before the last block is not an end.
        let mut long = [record(b"one"), vec![0; 32_768]].concat();
        long.extend(record(b"two"));
        long[8] ^= 1;
        assert_eq!(records(&long), Err(Damaged));
    }
}
