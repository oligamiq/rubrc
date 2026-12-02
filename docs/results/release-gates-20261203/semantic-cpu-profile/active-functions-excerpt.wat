;; Non-executable excerpt from hash-verified diagnostic slice, lines819934-820090
  (func (;257843;) (type 983) (param i32) (result i32)
    (local i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i64 f32 f64 v128 i64)
    global.get 14
    i32.const 16
    i32.sub
    local.tee 10
    global.set 14
    i32.const 3920452
    local.set 12
    call 1694
    local.get 12
    call 271
    i32.add
    i32.load
    i32.eqz
    call 1699
    if ;; label = @1
      block ;; label = @2
        i32.const 0
        i32.const 1
        local.set 13
        local.set 12
        call 1694
        local.get 12
        call 271
        i32.add
        local.get 13
        i32.atomic.rmw.xchg offset=3920952
        local.set 13
        call 1699
        local.get 13
        i32.eqz
        br_if 0 (;@2;)
        i32.const 1
        local.set 1
        loop ;; label = @3
          i32.const 3920952
          local.set 12
          call 1694
          local.get 12
          call 271
          i32.add
          i32.load
          i32.eqz
          call 1699
          if ;; label = @4
            i32.const 0
            i32.const 1
            local.set 13
            local.set 12
            call 1694
            local.get 12
            call 271
            i32.add
            local.get 13
            i32.atomic.rmw.xchg offset=3920952
            local.set 13
            call 1699
            local.get 13
            i32.eqz
            br_if 2 (;@2;)
          end
          local.get 1
          i32.const 63
          i32.and
          i32.eqz
          if ;; label = @4
            call 257778
            global.get 16
            if ;; label = @5
              i32.const 0
              return
            end
          end
          local.get 1
          i32.const 1
          i32.add
          local.set 1
          br 0 (;@3;)
        end
        i32.const 1
        global.set 16
        i32.const 0
        return
      end
      i32.const 3920452
      local.set 12
      call 1694
      local.get 12
      call 271
      i32.add
      i32.load
      i32.eqz
      call 1699
      if ;; label = @2
        i32.const 3920460
        i32.const 65536
        local.set 13
        local.set 12
        call 1694
        local.get 12
        call 271
        i32.add
        local.get 13
        i32.store
        i32.const 3920472
        i32.const 2
        local.set 13
        local.set 12
        local.get 12
        call 271
        i32.add
        local.get 13
        i32.store
        i32.const 3920464
        i64.const -1
        local.set 15
        local.set 12
        local.get 12
        call 271
        i32.add
        local.get 15
        i64.store align=4
        i32.const 3920456
        i32.const 65536
        local.set 13
        local.set 12
        local.get 12
        call 271
        i32.add
        local.get 13
        i32.store
        i32.const 3920920
        i64.const 2
        local.set 15
        local.set 12
        local.get 12
        call 271
        i32.add
        local.get 15
        i64.store align=4
        i32.const 3920452
        local.get 10
        i32.const 4
        i32.add
        i32.const -16
        i32.and
        i32.const 1431655768
        i32.xor
        local.set 13
        local.set 12
        local.get 12
        call 271
        i32.add
        local.get 13
        i32.store
        call 1699
