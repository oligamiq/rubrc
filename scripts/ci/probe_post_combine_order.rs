//! Reproduce the pinned post_combine HashMap iteration, not the whole lowering.
//! Input lines are original function index TAB import name from the verified merge.
use std::collections::{BTreeSet, HashMap};
use std::io::{self, Read};
fn main() {
    let mut text = String::new();
    io::stdin().read_to_string(&mut text).unwrap();
    let rows: Vec<(u32, String)> = text.lines().map(|line| {
        let (index, name) = line.split_once('\t').unwrap();
        (index.parse().unwrap(), name.to_owned())
    }).collect();
    assert!(rows.len() > 1);
    let mut orders = BTreeSet::new();
    let mut sorted_orders = BTreeSet::new();
    for _ in 0..64 {
        let map: HashMap<_, _> = rows.iter().cloned().collect();
        let order: Vec<_> = map.iter().filter(|(_, name)| {
            name.as_str() == "__wasip1_vfs_wasi_thread_spawn_wrapper"
                || name.as_str() == "__wasip1_vfs___self_proc_exit"
                || name.ends_with("_proc_exit")
        }).map(|(index, _)| *index).collect();
        let mut sorted = order.clone();
        sorted.sort_unstable();
        sorted_orders.insert(sorted);
        orders.insert(order);
    }
    assert!(orders.len() > 1, "no order variation reproduced");
    assert_eq!(sorted_orders.len(), 1);
    println!("sorted original-index orders: {}", sorted_orders.len());
    println!("distinct insertion orders: {}", orders.len());
    for order in orders { println!("{order:?}"); }
}
