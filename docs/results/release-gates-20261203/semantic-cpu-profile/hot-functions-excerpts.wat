;; diagnostic slice lines 2497-2501; not executable
  (func (;271;) (type 13) (result i32)
    (local i32 i32 i32 i64 f32 f64 v128 i64)
    i32.const 0
    i32.load offset=1134140
  )
;; diagnostic slice lines 6768-6801; not executable
  (func (;1694;) (type 14)
    (local i32 i32 i32 i32 i64 f32 f64 v128 i64)
    loop ;; label = @1
      block ;; label = @2
        i32.const 0
        i32.atomic.load offset=1136260
        local.tee 0
        i32.const -1
        i32.gt_s
        br_if 0 (;@2;)
        i32.const 1136260
        local.get 0
        i64.const -1
        call 280437
        drop
        br 1 (;@1;)
      end
      local.get 0
      i32.const 1073741823
      i32.and
      i32.const 1073741823
      i32.eq
      br_if 0 (;@1;)
      i32.const 0
      local.get 0
      local.get 0
      i32.const 1
      i32.add
      i32.atomic.rmw.cmpxchg offset=1136260
      local.get 0
      i32.ne
      br_if 0 (;@1;)
    end
  )
;; diagnostic slice lines 6814-6828; not executable
  (func (;1699;) (type 14)
    (local i32 i32 i32 i64 f32 f64 v128 i64)
    block ;; label = @1
      i32.const 0
      i32.const 1
      i32.atomic.rmw.sub offset=1136260
      i32.const 1073741825
      i32.ne
      br_if 0 (;@1;)
      i32.const 1136260
      i32.const 1
      call 280435
      drop
    end
  )
;; diagnostic slice lines 8113-8185; not executable
  (func (;1921;) (type 14)
    (local i32 i32 i32 i32 i32 i32 i64 f32 f64 v128 i64)
    global.get 0
    i32.const 16
    i32.sub
    local.tee 0
    global.set 0
    block ;; label = @1
      block ;; label = @2
        block ;; label = @3
          global.get 1
          i32.const 156
          i32.add
          i32.load
          local.tee 1
          i32.const 2
          i32.gt_u
          br_if 0 (;@3;)
          local.get 1
          call 1843
          local.set 2
          br 1 (;@2;)
        end
        local.get 1
        i32.const -8
        i32.add
        local.tee 2
        i32.const 1
        i32.atomic.rmw.add
        i32.const -1
        i32.le_s
        br_if 1 (;@1;)
      end
      local.get 0
      local.get 2
      i32.store offset=12
      block ;; label = @2
        local.get 2
        i32.const 1
        i32.atomic.rmw.sub offset=40
        i32.const 1
        i32.eq
        br_if 0 (;@2;)
        local.get 2
        i32.const 40
        i32.add
        local.set 1
        loop ;; label = @3
          local.get 1
          i32.const -1
          i64.const -1
          memory.atomic.wait32
          drop
          local.get 1
          i32.const 1
          i32.const 0
          i32.atomic.rmw.cmpxchg
          i32.const 1
          i32.ne
          br_if 0 (;@3;)
        end
      end
      block ;; label = @2
        local.get 2
        i32.const 1
        i32.atomic.rmw.sub
        i32.const 1
        i32.ne
        br_if 0 (;@2;)
        atomic.fence
        local.get 0
        i32.const 12
        i32.add
;; diagnostic slice lines 843729-843740; not executable
  (func (;280433;) (type 18) (param i32 i32 i64) (result i32)
    (local i32 i32 i32 i64 f32 f64 v128 i64)
    local.get 0
    local.get 1
    local.get 2
    i64.const 100000000
    local.get 2
    i64.const 100000000
    i64.lt_u
    select
    memory.atomic.wait32
  )
;; diagnostic slice lines 843750-843756; not executable
  (func (;280437;) (type 18) (param i32 i32 i64) (result i32)
    (local i32 i32 i32 i64 f32 f64 v128 i64)
    local.get 0
    local.get 1
    local.get 2
    memory.atomic.wait32
  )
