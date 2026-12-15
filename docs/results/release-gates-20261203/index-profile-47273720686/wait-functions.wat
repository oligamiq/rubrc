;; NON-EXECUTABLE excerpt; exact source identity in wait-function-identity.json
  (func (;263;) (type 1) (param i32)
    (local i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i64)
    global.get 0
    i32.const -64
    i32.add
    local.tee 3
    global.set 0
    global.get 1
    i32.const 168
    i32.add
    local.set 9
    local.get 0
    i32.const 12
    i32.add
    local.set 10
    local.get 0
    i32.const 8
    i32.add
    local.set 5
    local.get 3
    i32.const 45
    i32.add
    local.set 7
    local.get 0
    i32.const 28
    i32.add
    local.set 11
    loop ;; label = @1
      local.get 5
      i32.const 0
      i32.const 1
      i32.atomic.rmw.cmpxchg
      if ;; label = @2
        local.get 5
        call 222
      end
      local.get 10
      i32.const 1
      call 412
      block ;; label = @2
        block ;; label = @3
          block ;; label = @4
            local.get 0
            i32.load offset=24
            local.tee 1
            i32.eqz
            br_if 0 (;@4;)
            local.get 0
            local.get 1
            i32.const 1
            i32.sub
            i32.store offset=24
            local.get 0
            local.get 0
            i32.load offset=20
            local.tee 1
            i32.const 1
            i32.add
            local.tee 2
            local.get 0
            i32.load offset=12
            local.tee 4
            i32.const 0
            local.get 2
            local.get 4
            i32.ge_u
            select
            i32.sub
            i32.store offset=20
            local.get 0
            i32.load offset=16
            local.get 1
            i32.const 20
            i32.mul
            i32.add
            local.tee 2
            i32.load
            local.tee 1
            i32.const -1
            i32.eq
            br_if 0 (;@4;)
            local.get 3
            local.get 2
            i64.load offset=5 align=1
            i64.store offset=8
            local.get 3
            local.get 2
            i64.load offset=12 align=1
            i64.store offset=15 align=1
            local.get 2
            i32.load8_u offset=4
            local.set 2
            local.get 5
            i32.const 0
            i32.atomic.rmw.xchg
            i32.const 2
            i32.ne
            br_if 1 (;@3;)
            local.get 5
            i32.const 1
            memory.atomic.notify
            drop
            br 1 (;@3;)
          end
          local.get 0
          i32.atomic.load8_u offset=72
          if ;; label = @4
            local.get 5
            i32.const 0
            i32.atomic.rmw.xchg
            i32.const 2
            i32.ne
            br_if 2 (;@2;)
            local.get 5
            i32.const 1
            memory.atomic.notify
            drop
            br 2 (;@2;)
          end
          block ;; label = @4
            block ;; label = @5
              block ;; label = @6
                block ;; label = @7
                  block ;; label = @8
                    local.get 9
                    i32.load
                    local.tee 1
                    i32.const 2
                    i32.le_u
                    if ;; label = @9
                      local.get 1
                      call 45
                      local.set 2
                      br 1 (;@8;)
                    end
                    local.get 1
                    i32.const 8
                    i32.sub
                    local.tee 2
                    i32.const 1
                    i32.atomic.rmw.add
                    i32.const 0
                    i32.lt_s
                    br_if 1 (;@7;)
                  end
                  i32.const 40
                  call 1281
                  local.tee 4
                  i32.eqz
                  br_if 1 (;@6;)
                  local.get 4
                  local.get 2
                  i32.store offset=36
                  local.get 4
                  i32.const -1
                  i32.store offset=16
                  local.get 4
                  i64.const 1
                  i64.store offset=8 align=4
                  local.get 4
                  i64.const 4294967297
                  i64.store align=4
                  local.get 4
                  i32.const 1
                  i32.atomic.rmw.add
                  i32.const 0
                  i32.lt_s
                  br_if 0 (;@7;)
                  local.get 0
                  i32.load offset=40
                  local.tee 2
                  local.get 0
                  i32.load offset=28
                  local.tee 1
                  i32.eq
                  if ;; label = @8
                    local.get 11
                    call 400
                    local.get 0
                    i32.load offset=40
                    local.set 2
                    local.get 0
                    i32.load offset=28
                    local.set 1
                  end
                  local.get 0
                  local.get 2
                  i32.const 1
                  i32.add
                  i32.store offset=40
                  local.get 0
                  i32.load offset=32
                  local.get 0
                  i32.load offset=36
                  local.get 2
                  i32.add
                  local.tee 2
                  local.get 1
                  i32.const 0
                  local.get 1
                  local.get 2
                  i32.le_u
                  select
                  i32.sub
                  i32.const 3
                  i32.shl
                  i32.add
                  local.tee 1
                  i32.const 1071840
                  i32.store offset=4
                  local.get 1
                  local.get 4
                  i32.store
                  local.get 0
                  i32.const 0
                  i32.atomic.rmw.xchg offset=8
                  i32.const 2
                  i32.eq
                  if ;; label = @8
                    local.get 5
                    i32.const 1
                    memory.atomic.notify
                    drop
                  end
                  local.get 0
                  i32.atomic.load8_u offset=72
                  local.set 2
                  block ;; label = @8
                    local.get 4
                    i32.load offset=8
                    i32.const 1
                    i32.eq
                    if ;; label = @9
                      local.get 4
                      i32.const 16
                      i32.add
                      local.set 6
                      local.get 4
                      i32.const 12
                      i32.add
                      local.set 8
                      loop ;; label = @10
                        local.get 8
                        i32.const 0
                        i32.const 1
                        i32.atomic.rmw.cmpxchg
                        if ;; label = @11
                          local.get 8
                          call 222
                        end
                        local.get 6
                        i64.load align=4
                        local.set 12
                        local.get 6
                        i32.const -1
                        i32.store
                        local.get 3
                        local.get 6
                        i32.load offset=16
                        i32.store offset=56
                        local.get 3
                        local.get 6
                        i64.load offset=8 align=4
                        i64.store offset=48
                        local.get 3
                        local.get 12
                        i64.store offset=40
                        local.get 8
                        i32.const 0
                        i32.atomic.rmw.xchg
                        i32.const 2
                        i32.eq
                        if ;; label = @11
                          local.get 8
                          i32.const 1
                          memory.atomic.notify
                          drop
                        end
                        local.get 3
                        i32.load offset=40
                        local.tee 1
                        i32.const -1
                        i32.ne
                        br_if 2 (;@8;)
                        local.get 2
                        i32.const 255
                        i32.and
                        br_if 2 (;@8;)
                        block ;; label = @11
                          local.get 9
                          i32.load
                          local.tee 1
                          i32.const 2
                          i32.le_u
                          if ;; label = @12
                            local.get 1
                            call 45
                            local.set 1
                            br 1 (;@11;)
                          end
                          local.get 1
                          i32.const 8
                          i32.sub
                          local.tee 1
                          i32.const 1
                          i32.atomic.rmw.add
                          i32.const 0
                          i32.lt_s
                          br_if 4 (;@7;)
                        end
                        local.get 1
                        i32.const 1
                        i32.atomic.rmw.sub offset=40
                        i32.const 1
                        i32.ne
                        if ;; label = @11
                          local.get 1
                          i32.const 40
                          i32.add
                          local.set 2
                          loop ;; label = @12
                            local.get 2
                            i32.const -1
                            i64.const -1
                            memory.atomic.wait32
                            drop
                            local.get 2
                            i32.const 1
                            i32.const 0
                            i32.atomic.rmw.cmpxchg
                            i32.const 1
                            i32.ne
                            br_if 0 (;@12;)
                          end
                        end
                        local.get 1
                        i32.const 1
                        i32.atomic.rmw.sub
                        i32.const 1
                        i32.eq
                        if ;; label = @11
                          local.get 1
                          call 46
                        end
                        local.get 0
                        i32.atomic.load8_u offset=72
                        local.set 2
                        local.get 4
                        i32.load offset=8
                        br_if 0 (;@10;)
                      end
                    end
                    i32.const 1112316
                    call 72
                    unreachable
                  end
                  local.get 1
                  i32.const -1
                  i32.ne
                  if ;; label = @8
                    local.get 3
                    local.get 7
                    i64.load align=1
                    i64.store offset=24
                    local.get 3
                    local.get 7
                    i64.load offset=7 align=1
                    i64.store offset=31 align=1
                    local.get 3
                    i32.load8_u offset=44
                    local.set 2
                    br 3 (;@5;)
                  end
                  local.get 5
                  i32.const 0
                  i32.const 1
                  i32.atomic.rmw.cmpxchg
                  if ;; label = @8
                    local.get 5
                    call 222
                  end
                  local.get 0
                  i32.load offset=24
                  local.tee 2
                  if (result i32) ;; label = @8
                    local.get 0
                    local.get 2
                    i32.const 1
                    i32.sub
                    i32.store offset=24
                    local.get 0
                    local.get 0
                    i32.load offset=20
                    local.tee 1
                    i32.const 1
                    i32.add
                    local.tee 2
                    local.get 0
                    i32.load offset=12
                    local.tee 6
                    i32.const 0
                    local.get 2
                    local.get 6
                    i32.ge_u
                    select
                    i32.sub
                    i32.store offset=20
                    local.get 3
                    local.get 0
                    i32.load offset=16
                    local.get 1
                    i32.const 20
                    i32.mul
                    i32.add
                    local.tee 1
                    i64.load offset=5 align=1
                    i64.store offset=24
                    local.get 3
                    local.get 1
                    i64.load offset=12 align=1
                    i64.store offset=31 align=1
                    local.get 1
                    i32.load8_u offset=4
                    local.set 2
                    local.get 1
                    i32.load
                  else
                    i32.const -1
                  end
                  local.set 1
                  local.get 5
                  i32.const 0
                  i32.atomic.rmw.xchg
                  i32.const 2
                  i32.eq
                  if ;; label = @8
                    local.get 5
                    i32.const 1
                    memory.atomic.notify
                    drop
                  end
                  local.get 1
                  i32.const -1
                  i32.ne
                  br_if 2 (;@5;)
                  i32.const 2
                  local.set 2
                  i32.const -1
                  local.set 1
                  br 3 (;@4;)
                end
                unreachable
              end
              i32.const 40
              call 170
              unreachable
            end
            local.get 3
            local.get 3
            i64.load offset=31 align=1
            i64.store offset=15 align=1
            local.get 3
            local.get 3
            i64.load offset=24
            i64.store offset=8
          end
          local.get 4
          i32.const 1
          i32.atomic.rmw.sub
          i32.const 1
          i32.eq
          if ;; label = @4
            local.get 4
            call 413
          end
          local.get 1
          i32.const -1
          i32.ne
          br_if 0 (;@3;)
          local.get 2
          i32.const 255
          i32.and
          i32.const 2
          i32.eq
          br_if 1 (;@2;)
          i32.const 1111920
          i32.const 40
          i32.const 1076300
          call 156
          unreachable
        end
        local.get 7
        local.get 3
        i64.load offset=15 align=1
        i64.store offset=7 align=1
        local.get 7
        local.get 3
        i64.load offset=8
        i64.store align=1
        local.get 3
        local.get 2
        i32.store8 offset=44
        local.get 3
        local.get 1
        i32.store offset=40
        local.get 3
        i32.const 40
        i32.add
        local.get 0
        call 264
        br_if 1 (;@1;)
      end
    end
    local.get 3
    i32.const -64
    i32.sub
    global.set 0
  )
  (func (;317;) (type 8) (param i32 i32 i32 i32) (result i32)
    (local i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i64)
    global.get 0
    i32.const -64
    i32.add
    local.tee 6
    global.set 0
    i32.const 8
    local.set 14
    block ;; label = @1
      block ;; label = @2
        block ;; label = @3
          local.get 0
          br_table 0 (;@3;) 2 (;@1;) 2 (;@1;) 1 (;@2;)
        end
        i32.const 0
        local.set 14
        local.get 2
        if ;; label = @3
          global.get 1
          local.tee 0
          i32.const 96
          i32.add
          local.set 15
          local.get 0
          i32.const 168
          i32.add
          local.set 18
          local.get 6
          i32.const 16
          i32.add
          local.set 12
          loop ;; label = @4
            local.get 6
            i32.const 12
            i32.add
            local.get 1
            i32.const 8
            call 242557
            block ;; label = @5
              block ;; label = @6
                block (result i32) ;; label = @7
                  block ;; label = @8
                    block ;; label = @9
                      block ;; label = @10
                        local.get 6
                        i32.load offset=16
                        local.tee 10
                        i32.const 0
                        i32.ge_s
                        if ;; label = @11
                          local.get 6
                          i32.load offset=12
                          local.set 19
                          block ;; label = @12
                            local.get 10
                            i32.eqz
                            if ;; label = @13
                              i32.const 1
                              local.set 9
                              br 1 (;@12;)
                            end
                            local.get 10
                            call 1281
                            local.tee 9
                            i32.eqz
                            br_if 2 (;@10;)
                          end
                          i32.const 1120632
                          i32.atomic.load
                          if ;; label = @12
                            local.get 6
                            i32.const 1120536
                            i32.store offset=40
                            local.get 6
                            local.get 6
                            i32.const 40
                            i32.add
                            i32.store offset=12
                            i32.const 1120632
                            local.get 6
                            i32.const 12
                            i32.add
                            i32.const 1071236
                            call 43
                          end
                          i32.const 0
                          i32.const 0
                          i32.const 1
                          i32.atomic.rmw8.cmpxchg_u offset=1120536
                          if ;; label = @12
                            i32.const 1120536
                            call 44
                          end
                          block ;; label = @12
                            i32.const 1120544
                            i32.load
                            i32.const 2
                            i32.ne
                            if ;; label = @13
                              block ;; label = @14
                                local.get 18
                                i32.load
                                local.tee 0
                                i32.const 2
                                i32.le_u
                                if ;; label = @15
                                  local.get 0
                                  call 45
                                  local.set 0
                                  br 1 (;@14;)
                                end
                                local.get 0
                                i32.const 8
                                i32.sub
                                local.tee 0
                                i32.const 1
                                i32.atomic.rmw.add
                                i32.const 0
                                i32.lt_s
                                br_if 5 (;@9;)
                              end
                              i32.const 1120552
                              i64.load
                              local.get 0
                              i64.load offset=8
                              local.get 0
                              i32.const 1
                              i32.atomic.rmw.sub
                              i32.const 1
                              i32.eq
                              if ;; label = @14
                                local.get 0
                                call 46
                              end
                              i64.eq
                              br_if 1 (;@12;)
                            end
                            i32.const 0
                            i32.const 1
                            i32.const 0
                            i32.atomic.rmw8.cmpxchg_u offset=1120536
                            i32.const 1
                            i32.ne
                            if ;; label = @13
                              i32.const 1120536
                              call 47
                            end
                            i32.const 1121292
                            i32.atomic.load
                            if ;; label = @13
                              local.get 6
                              i32.const 1121292
                              i32.store offset=40
                              local.get 6
                              local.get 6
                              i32.const 40
                              i32.add
                              i32.store offset=12
                              i32.const 1121292
                              local.get 6
                              i32.const 12
                              i32.add
                              i32.const 1071376
                              call 43
                            end
                            i32.const 0
                            i32.const 0
                            i32.const 1
                            i32.atomic.rmw8.cmpxchg_u offset=1121296
                            i32.eqz
                            br_if 4 (;@8;)
                            i32.const 0
                            br 5 (;@7;)
                          end
                          i32.const 0
                          local.set 8
                          block ;; label = @12
                            i32.const 1120584
                            i32.load
                            local.tee 4
                            i32.eqz
                            if ;; label = @13
                              i32.const 1120588
                              i32.load8_u
                              i32.const 1
                              i32.and
                              i32.eqz
                              br_if 1 (;@12;)
                            end
                            local.get 10
                            local.get 4
                            local.get 4
                            local.get 10
                            i32.gt_u
                            select
                            local.tee 11
                            i32.eqz
                            br_if 0 (;@12;)
                            i32.const 1120576
                            i32.load
                            local.set 16
                            i32.const 1120572
                            i32.load
                            local.set 13
                            i32.const 1120580
                            i32.load
                            local.set 5
                            local.get 11
                            i32.const 1
                            i32.and
                            if (result i32) ;; label = @13
                              block ;; label = @14
                                local.get 4
                                i32.eqz
                                if ;; label = @15
                                  i32.const 0
                                  local.set 4
                                  i32.const 0
                                  local.set 0
                                  br 1 (;@14;)
                                end
                                i32.const 1120584
                                local.get 4
                                i32.const 1
                                i32.sub
                                local.tee 4
                                i32.store
                                i32.const 1120580
                                local.get 5
                                i32.const 1
                                i32.add
                                local.tee 0
                                local.get 13
                                i32.const 0
                                local.get 0
                                local.get 13
                                i32.ge_u
                                select
                                i32.sub
                                local.tee 7
                                i32.store
                                local.get 5
                                local.get 16
                                i32.add
                                i32.load8_u
                                local.set 0
                                local.get 7
                                local.set 5
                              end
                              local.get 9
                              local.get 0
                              i32.store8
                              local.get 9
                              i32.const 1
                              i32.add
                            else
                              local.get 9
                            end
                            local.set 7
                            i32.const 1
                            local.set 8
                            local.get 11
                            i32.const 1
                            i32.eq
                            br_if 0 (;@12;)
                            local.get 9
                            local.get 11
                            i32.add
                            local.set 20
                            loop ;; label = @13
                              local.get 7
                              block (result i32) ;; label = @14
                                local.get 4
                                i32.eqz
                                if ;; label = @15
                                  i32.const 0
                                  local.set 4
                                  local.get 7
                                  i32.const 0
                                  i32.store8
                                  local.get 7
                                  i32.const 2
                                  i32.add
                                  local.set 7
                                  i32.const 0
                                  br 1 (;@14;)
                                end
                                local.get 4
                                i32.const 1
                                i32.sub
                                local.set 8
                                i32.const 0
                                local.set 4
                                i32.const 1120584
                                local.get 8
                                i32.store
                                i32.const 1120580
                                local.get 5
                                i32.const 1
                                i32.add
                                local.tee 0
                                local.get 13
                                i32.const 0
                                local.get 0
                                local.get 13
                                i32.ge_u
                                select
                                i32.sub
                                local.tee 0
                                i32.store
                                local.get 7
                                local.get 5
                                local.get 16
                                i32.add
                                i32.load8_u
                                i32.store8
                                local.get 7
                                i32.const 2
                                i32.add
                                local.set 7
                                local.get 8
                                i32.eqz
                                if ;; label = @15
                                  local.get 0
                                  local.set 5
                                  i32.const 0
                                  br 1 (;@14;)
                                end
                                i32.const 1120584
                                local.get 8
                                i32.const 1
                                i32.sub
                                local.tee 4
                                i32.store
                                i32.const 1120580
                                local.get 0
                                i32.const 1
                                i32.add
                                local.tee 5
                                local.get 13
                                i32.const 0
                                local.get 5
                                local.get 13
                                i32.ge_u
                                select
                                i32.sub
                                local.tee 5
                                i32.store
                                local.get 0
                                local.get 16
                                i32.add
                                i32.load8_u
                              end
                              i32.store8 offset=1
                              local.get 7
                              local.get 20
                              i32.ne
                              br_if 0 (;@13;)
                            end
                            local.get 11
                            local.set 8
                          end
                          i32.const 0
                          i32.const 1
                          i32.const 0
                          i32.atomic.rmw8.cmpxchg_u offset=1120536
                          i32.const 1
                          i32.eq
                          br_if 6 (;@5;)
                          i32.const 1120536
                          local.set 0
                          br 5 (;@6;)
                        end
                        call 99
                        unreachable
                      end
                      i32.const 1
                      local.get 10
                      call 56
                    end
                    unreachable
                  end
                  i32.const 1
                end
                local.set 0
                loop ;; label = @7
                  block ;; label = @8
                    block ;; label = @9
                      block ;; label = @10
                        block ;; label = @11
                          local.get 0
                          i32.eqz
                          if ;; label = @12
                            i32.const 1121296
                            call 44
                            br 1 (;@11;)
                          end
                          i32.const 1121308
                          i32.load
                          local.tee 0
                          if ;; label = @12
                            i32.const 1121304
                            i32.load
                            local.set 4
                            local.get 10
                            local.get 0
                            local.get 0
                            local.get 10
                            i32.gt_u
                            select
                            local.tee 8
                            if ;; label = @13
                              local.get 9
                              local.get 4
                              local.get 8
                              memory.copy
                            end
                            i32.const 1121308
                            i32.const 0
                            i32.store
                            local.get 0
                            local.get 8
                            i32.sub
                            local.set 5
                            block ;; label = @13
                              block ;; label = @14
                                local.get 10
                                i32.eqz
                                br_if 0 (;@14;)
                                local.get 0
                                local.get 10
                                i32.le_u
                                br_if 1 (;@13;)
                                local.get 5
                                i32.eqz
                                br_if 0 (;@14;)
                                local.get 4
                                local.get 4
                                local.get 8
                                i32.add
                                local.get 5
                                memory.copy
                              end
                              i32.const 1121308
                              local.get 5
                              i32.store
                            end
                            i32.const 0
                            i32.const 1
                            i32.const 0
                            i32.atomic.rmw8.cmpxchg_u offset=1121296
                            i32.const 1
                            i32.eq
                            br_if 7 (;@5;)
                            i32.const 1121296
                            local.set 0
                            br 6 (;@6;)
                          end
                          local.get 6
                          i32.const 0
                          i32.store offset=12
                          block ;; label = @12
                            local.get 15
                            local.tee 4
                            i32.load8_u offset=24
                            i32.const 1
                            i32.eq
                            br_if 0 (;@12;)
                            local.get 4
                            call 318
                            local.tee 4
                            br_if 0 (;@12;)
                            local.get 6
                            i32.const 40
                            i32.add
                            call 319
                            local.get 12
                            local.get 6
                            i64.load offset=40 align=4
                            i64.store align=4
                            local.get 12
                            local.get 6
                            i64.load offset=48 align=4
                            i64.store offset=8 align=4
                            local.get 12
                            local.get 6
                            i64.load offset=56 align=4
                            i64.store offset=16 align=4
                            local.get 6
                            i32.const 1
                            i32.store offset=12
                            local.get 12
                            local.set 4
                          end
                          loop ;; label = @12
                            i32.const 1121868
                            i32.atomic.load
                            local.tee 0
                            i32.eqz
                            if ;; label = @13
                              call 320
                              local.set 0
                            end
                            i32.const -309824736
                            i32.const 0
                            local.get 0
                            i32.load offset=8
                            i32.sub
                            i32.shr_u
                            local.tee 5
                            local.get 0
                            i32.load offset=4
                            local.tee 7
                            i32.ge_u
                            br_if 2 (;@10;)
                            local.get 0
                            i32.load
                            local.get 5
                            i32.const 6
                            i32.shl
                            i32.add
                            local.tee 5
                            i32.const 0
                            i32.const 1
                            i32.atomic.rmw.cmpxchg offset=24
                            if ;; label = @13
                              local.get 5
                              i32.const 24
                              i32.add
                              call 321
                            end
                            local.get 0
                            i32.const 1121868
                            i32.atomic.load
                            i32.ne
                            if ;; label = @13
                              local.get 5
                              i32.const 1
                              i32.atomic.rmw.sub offset=24
                              local.tee 0
                              i32.const 4
                              i32.lt_u
                              br_if 1 (;@12;)
                              local.get 0
                              i32.const 2
                              i32.and
                              br_if 1 (;@12;)
                              local.get 5
                              i32.const 24
                              i32.add
                              call 322
                              br 1 (;@12;)
                            end
                          end
                          block ;; label = @12
                            block ;; label = @13
                              i32.const 1121312
                              i32.atomic.load
                              local.tee 0
                              if ;; label = @14
                                local.get 0
                                i32.const 1121296
                                i32.eq
                                br_if 1 (;@13;)
                                i32.const 1
                                local.set 0
                                i32.const 0
                                local.set 7
                                local.get 5
                                i32.const 1
                                i32.atomic.rmw.sub offset=24
                                local.tee 4
                                i32.const 4
                                i32.lt_u
                                br_if 2 (;@12;)
                                local.get 4
                                i32.const 2
                                i32.and
                                br_if 2 (;@12;)
                                local.get 5
                                i32.const 24
                                i32.add
                                call 322
                                br 2 (;@12;)
                              end
                              i32.const 1121312
                              i32.const 1121296
                              i32.atomic.store
                            end
                            local.get 4
                            i32.const 0
                            i32.store offset=8
                            local.get 4
                            i32.const 0
                            i32.store8 offset=20
                            local.get 4
                            i32.const 1121312
                            i32.atomic.store offset=4
                            local.get 4
                            i32.const 0
                            i32.store offset=16
                            local.get 4
                            i32.const 1
                            i32.atomic.store
                            block ;; label = @13
                              local.get 5
                              i32.load offset=28
                              if ;; label = @14
                                local.get 5
                                i32.load offset=32
                                local.get 4
                                i32.store offset=8
                                br 1 (;@13;)
                              end
                              local.get 5
                              local.get 4
                              i32.store offset=28
                            end
                            local.get 5
                            local.get 4
                            i32.store offset=32
                            block ;; label = @13
                              local.get 5
                              i32.const 1
                              i32.atomic.rmw.sub offset=24
                              local.tee 0
                              i32.const 4
                              i32.lt_u
                              br_if 0 (;@13;)
                              local.get 0
                              i32.const 2
                              i32.and
                              br_if 0 (;@13;)
                              local.get 5
                              i32.const 24
                              i32.add
                              call 322
                            end
                            i32.const 0
                            i32.const 1
                            i32.const 0
                            i32.atomic.rmw8.cmpxchg_u offset=1121296
                            i32.const 1
                            i32.ne
                            if ;; label = @13
                              i32.const 1121296
                              call 47
                            end
                            local.get 4
                            i32.atomic.load
                            i32.const 1
                            i32.eq
                            if ;; label = @13
                              loop ;; label = @14
                                local.get 4
                                i32.const 1
                                i64.const -1
                                memory.atomic.wait32
                                drop
                                local.get 4
                                i32.atomic.load
                                i32.const 1
                                i32.eq
                                br_if 0 (;@14;)
                              end
                            end
                            local.get 4
                            i32.load offset=12
                            i32.const 1
                            i32.eq
                            local.set 7
                            i32.const 0
                            local.set 0
                          end
                          local.get 6
                          i32.load offset=12
                          if ;; label = @12
                            i32.const 0
                            i32.const 1
                            i32.atomic.rmw.sub offset=1121864
                            drop
                          end
                          local.get 0
                          br_if 2 (;@9;)
                          local.get 7
                          br_if 0 (;@11;)
                          i32.const 0
                          i32.const 0
                          i32.const 1
                          i32.atomic.rmw8.cmpxchg_u offset=1121296
                          br_if 3 (;@8;)
                        end
                        i32.const 1
                        local.set 0
                        br 3 (;@7;)
                      end
                      local.get 5
                      local.get 7
                      i32.const 1098924
                      call 308
                      unreachable
                    end
                    i32.const 1098780
                    i32.const 125
                    i32.const 1098844
                    call 171
                    unreachable
                  end
                  i32.const 0
                  local.set 0
                  br 0 (;@7;)
                end
                unreachable
              end
              local.get 0
              call 47
            end
            local.get 19
            local.get 9
            local.get 8
            call 242563
            local.get 10
            if ;; label = @5
              local.get 9
              call 1282
            end
            local.get 8
            local.get 17
            i32.add
            local.set 17
            local.get 1
            i32.const 8
            i32.add
            local.set 1
            local.get 2
            i32.const 1
            i32.sub
            local.tee 2
            br_if 0 (;@4;)
          end
        end
        local.get 6
        local.get 17
        i32.store offset=12
        local.get 3
        local.get 6
        i32.const 12
        i32.add
        i32.const 4
        call 242563
        br 1 (;@1;)
      end
      local.get 6
      i32.const 40
      i32.add
      local.get 0
      call 168
      local.get 6
      i32.load offset=40
      local.tee 5
      i32.eqz
      br_if 0 (;@1;)
      local.get 2
      i32.const 1
      i32.add
      local.set 7
      local.get 6
      i32.load offset=48
      local.tee 8
      i32.const 20
      i32.add
      i32.load
      local.set 0
      block (result i32) ;; label = @2
        block ;; label = @3
          loop ;; label = @4
            block ;; label = @5
              local.get 7
              i32.const 1
              i32.sub
              local.tee 7
              i32.eqz
              br_if 0 (;@5;)
              local.get 6
              i32.const 12
              i32.add
              local.tee 2
              local.get 1
              i32.const 8
              call 242557
              local.get 6
              i32.load offset=16
              local.set 9
              local.get 6
              i32.load offset=12
              local.set 11
              local.get 2
              i32.const 1120648
              local.get 8
              i32.load offset=16
              call 129
              i32.const 8
              local.get 6
              i32.load offset=12
              local.tee 12
              i32.eqz
              br_if 3 (;@2;)
              drop
              block (result i64) ;; label = @6
                i64.const 2031617
                local.get 6
                i32.load offset=20
                local.tee 2
                i32.load
                br_if 0 (;@6;)
                drop
                i64.const 2031616
                local.get 2
                i32.load offset=12
                local.tee 15
                local.get 0
                i32.le_u
                br_if 0 (;@6;)
                drop
                local.get 11
                local.get 2
                i32.load offset=8
                local.get 0
                i32.add
                local.get 9
                local.get 15
                local.get 0
                i32.sub
                local.tee 11
                local.get 9
                local.get 11
                i32.lt_u
                select
                local.tee 11
                call 242563
                local.get 2
                local.get 2
                i64.load offset=32
                i64.const 1
                i64.add
                i64.store offset=32
                local.get 11
                i64.extend_i32_u
                i64.const 32
                i64.shl
                i64.const 2031616
                i64.or
              end
              local.set 21
              local.get 12
              i32.const -4
              i32.const 0
              i32.atomic.rmw.cmpxchg
              i32.const -4
              i32.ne
              if ;; label = @6
                local.get 12
                call 130
              end
              i32.const 8
              local.get 21
              i64.const 65535
              i64.and
              i64.const 2
              i64.eq
              br_if 3 (;@2;)
              drop
              local.get 21
              i32.wrap_i64
              i32.const 1
              i32.and
              br_if 2 (;@3;)
              local.get 21
              i64.const 32
              i64.shr_u
              local.tee 21
              i64.eqz
              br_if 0 (;@5;)
              local.get 1
              i32.const 8
              i32.add
              local.set 1
              local.get 21
              i32.wrap_i64
              local.tee 2
              local.get 0
              i32.add
              local.set 0
              local.get 2
              local.get 4
              i32.add
              local.set 4
              local.get 2
              local.get 9
              i32.ge_u
              br_if 1 (;@4;)
            end
          end
          local.get 8
          i32.const 20
          i32.add
          local.get 0
          i32.store
          local.get 6
          local.get 4
          i32.store offset=12
          local.get 3
          local.get 6
          i32.const 12
          i32.add
          i32.const 4
          call 242563
          i32.const 0
          local.set 14
          local.get 5
          i32.const -4
          i32.const 0
          i32.atomic.rmw.cmpxchg
          i32.const -4
          i32.eq
          br_if 2 (;@1;)
          local.get 5
          call 130
          br 2 (;@1;)
        end
        local.get 21
        i64.const 16
        i64.shr_u
        i32.wrap_i64
      end
      local.set 14
      local.get 5
      i32.const -4
      i32.const 0
      i32.atomic.rmw.cmpxchg
      i32.const -4
      i32.eq
      br_if 0 (;@1;)
      local.get 5
      call 130
    end
    local.get 6
    i32.const -64
    i32.sub
    global.set 0
    local.get 14
  )
  (func (;541;) (type 26)
    (local i32)
    loop ;; label = @1
      i32.const 1121956
      i32.atomic.load
      local.tee 0
      i32.const 0
      i32.lt_s
      if ;; label = @2
        i32.const 1121956
        local.get 0
        i64.const -1
        memory.atomic.wait32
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
      i32.atomic.rmw.cmpxchg offset=1121956
      local.get 0
      i32.ne
      br_if 0 (;@1;)
    end
  )
  (func (;654;) (type 8) (param i32 i32 i32 i32) (result i32)
    (local i32 i32 i32 i64 i64 i64)
    global.get 0
    i32.const 48
    i32.sub
    local.tee 4
    global.set 0
    i32.const 28
    local.set 5
    block ;; label = @1
      block ;; label = @2
        block ;; label = @3
          block ;; label = @4
            local.get 2
            br_table 3 (;@1;) 0 (;@4;) 1 (;@3;)
          end
          local.get 4
          i32.const 16
          i32.add
          local.tee 2
          local.get 0
          i32.const 8
          call 242557
          local.get 4
          i64.load offset=16
          local.set 9
          local.get 2
          local.get 0
          i32.const 8
          i32.add
          i32.const 1
          call 242557
          local.get 4
          i32.load8_u offset=16
          local.get 2
          local.get 0
          i32.const 16
          i32.add
          i32.const 4
          call 242557
          local.get 4
          i32.load offset=16
          local.set 5
          local.get 2
          local.get 0
          i32.const 24
          i32.add
          i32.const 8
          call 242557
          local.get 4
          i64.load offset=16
          local.set 7
          local.get 2
          local.get 0
          i32.const 32
          i32.add
          i32.const 8
          call 242557
          local.get 2
          local.get 0
          i32.const 40
          i32.add
          i32.const 2
          call 242557
          i32.eqz
          br_if 1 (;@2;)
        end
        i32.const 58
        local.set 5
        br 1 (;@1;)
      end
      local.get 4
      i32.load16_u offset=16
      i32.const 1
      i32.and
      i32.eqz
      if ;; label = @2
        local.get 5
        i64.const 0
        local.get 4
        i32.const 16
        i32.add
        call 3
        local.set 0
        local.get 7
        i64.const -1
        local.get 7
        local.get 4
        i64.load offset=16
        local.tee 8
        i64.add
        local.tee 7
        local.get 7
        local.get 8
        i64.lt_u
        select
        local.get 0
        select
        local.set 7
      end
      local.get 4
      i32.const 0
      i32.store offset=12
      loop ;; label = @2
        block ;; label = @3
          local.get 5
          i64.const 0
          local.get 4
          i32.const 16
          i32.add
          call 3
          local.set 0
          i64.const 0
          local.get 4
          i64.load offset=16
          local.get 0
          select
          local.tee 8
          local.get 7
          i64.ge_u
          br_if 0 (;@3;)
          local.get 4
          i32.const 12
          i32.add
          i32.const 0
          i64.const 100000000
          local.get 7
          local.get 8
          i64.sub
          local.tee 8
          local.get 8
          i64.const 100000000
          i64.ge_u
          select
          memory.atomic.wait32
          drop
          call 4
          drop
          br 1 (;@2;)
        end
      end
      i32.const 0
      local.set 5
      local.get 4
      i32.const 0
      i32.store16 offset=40
      local.get 4
      i64.const 0
      i64.store offset=32
      local.get 4
      i32.const 0
      i32.store8 offset=26
      local.get 4
      i32.const 0
      i32.store16 offset=24
      local.get 4
      local.get 9
      i64.store offset=16
      local.get 1
      local.get 4
      i32.const 16
      i32.add
      local.tee 0
      i32.const 32
      call 242563
      local.get 4
      i32.const 1
      i32.store offset=16
      local.get 3
      local.get 0
      i32.const 4
      call 242563
    end
    local.get 4
    i32.const 48
    i32.add
    global.set 0
    local.get 5
  )
  (func (;1224;) (type 34) (param i32 i32 i32 i64) (result i32)
    (local i32 i32 i32 i32 i32 i32 i32 i32 i64 i64)
    global.get 0
    i32.const 48
    i32.sub
    local.tee 4
    global.set 0
    i32.const 1121416
    i32.atomic.load
    if ;; label = @1
      local.get 4
      i32.const 1121416
      i32.store offset=44
      local.get 4
      local.get 4
      i32.const 44
      i32.add
      i32.store
      i32.const 1121416
      local.get 4
      i32.const 1111776
      call 43
    end
    local.get 4
    local.get 1
    i64.extend_i32_u
    local.get 0
    i64.extend_i32_u
    i64.const 32
    i64.shl
    i64.or
    call 1218
    block ;; label = @1
      block ;; label = @2
        local.get 4
        i64.load
        i64.const 1
        i64.eq
        if ;; label = @3
          local.get 4
          i32.load offset=32
          local.set 6
          local.get 4
          i32.load offset=28
          local.set 5
          local.get 4
          i32.load offset=24
          local.set 7
          local.get 4
          i64.load offset=16
          local.set 12
          local.get 4
          i64.load offset=8
          local.set 13
          i32.const 4
          call 1281
          local.tee 9
          i32.eqz
          br_if 2 (;@1;)
          local.get 9
          i32.const 0
          i32.store
          local.get 7
          local.get 5
          i32.load
          local.tee 10
          i32.add
          local.tee 8
          i32.load8_u
          local.set 11
          local.get 8
          local.get 12
          i32.wrap_i64
          i32.const 25
          i32.shr_u
          local.tee 8
          i32.store8
          local.get 10
          local.get 5
          i32.load offset=4
          local.get 7
          i32.const 8
          i32.sub
          i32.and
          i32.add
          i32.const 8
          i32.add
          local.get 8
          i32.store8
          local.get 5
          local.get 5
          i32.load offset=12
          i32.const 1
          i32.add
          i32.store offset=12
          local.get 5
          local.get 5
          i32.load offset=8
          local.get 11
          i32.const 1
          i32.and
          i32.sub
          i32.store offset=8
          local.get 10
          local.get 7
          i32.const 4
          i32.shl
          i32.sub
          local.tee 7
          i32.const 8
          i32.sub
          local.tee 5
          local.get 9
          i32.store
          local.get 7
          i32.const 16
          i32.sub
          local.get 13
          i64.store
          br 1 (;@2;)
        end
        local.get 4
        i32.load offset=24
        i32.const 8
        i32.sub
        local.set 5
        local.get 4
        i32.load offset=32
        local.set 6
      end
      block ;; label = @2
        local.get 0
        i32.eqz
        if ;; label = @3
          call 541
          local.get 1
          i32.const 1121828
          i32.load
          i32.add
          i32.atomic.load
          local.set 0
          br 1 (;@2;)
        end
        local.get 0
        i32.const 1
        i32.eq
        if ;; label = @3
          call 541
          local.get 1
          i32.const 1121836
          i32.load
          i32.add
          i32.atomic.load
          local.set 0
          br 1 (;@2;)
        end
        local.get 0
        i32.const 2
        i32.eq
        if ;; label = @3
          call 541
          local.get 1
          i32.const 1121824
          i32.load
          i32.add
          i32.atomic.load
          local.set 0
          br 1 (;@2;)
        end
        local.get 0
        i32.const 3
        i32.eq
        if ;; label = @3
          call 541
          local.get 1
          i32.const 1121832
          i32.load
          i32.add
          i32.atomic.load
          local.set 0
          br 1 (;@2;)
        end
        local.get 0
        i32.const 4
        i32.eq
        if ;; label = @3
          call 541
          local.get 1
          i32.const 1121840
          i32.load
          i32.add
          i32.atomic.load
          local.set 0
          br 1 (;@2;)
        end
        unreachable
      end
      i32.const 0
      i32.const 1
      i32.atomic.rmw.sub offset=1121956
      i32.const 1073741825
      i32.eq
      if ;; label = @2
        i32.const 1121956
        i32.const 1
        memory.atomic.notify
        drop
      end
      block ;; label = @2
        local.get 0
        local.get 2
        i32.eq
        if ;; label = @3
          local.get 5
          i32.load
          local.tee 0
          i32.load
          local.set 1
          local.get 6
          i32.const -4
          i32.const 0
          i32.atomic.rmw.cmpxchg
          i32.const -4
          i32.ne
          if ;; label = @4
            local.get 6
            call 130
          end
          local.get 0
          local.get 1
          local.get 3
          memory.atomic.wait32
          local.set 5
          br 1 (;@2;)
        end
        i32.const 1
        local.set 5
        local.get 6
        i32.const -4
        i32.const 0
        i32.atomic.rmw.cmpxchg
        i32.const -4
        i32.eq
        br_if 0 (;@2;)
        local.get 6
        call 130
      end
      local.get 4
      i32.const 48
      i32.add
      global.set 0
      local.get 5
      return
    end
    i32.const 4
    call 170
    unreachable
  )
