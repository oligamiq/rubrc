(;@42f7d ;)  (func (;352;) (type 1) (param i32)
(;@42f7e ;)    (local i32 i32 i32 i32)
(;@42f80 ;)    global.get 0
(;@42f82 ;)    i32.const 48
(;@42f84 ;)    i32.sub
(;@42f85 ;)    local.tee 2
(;@42f87 ;)    global.set 0
(;@42f89 ;)    local.get 2
(;@42f8b ;)    local.get 0
(;@42f8d ;)    i64.load offset=32 align=4
(;@42f90 ;)    i64.store offset=40
(;@42f93 ;)    local.get 2
(;@42f95 ;)    local.get 0
(;@42f97 ;)    i64.load offset=24 align=4
(;@42f9a ;)    i64.store offset=32
(;@42f9d ;)    local.get 2
(;@42f9f ;)    local.get 0
(;@42fa1 ;)    i64.load align=4
(;@42fa4 ;)    i64.store offset=8
(;@42fa7 ;)    local.get 2
(;@42fa9 ;)    local.get 0
(;@42fab ;)    i64.load offset=8 align=4
(;@42fae ;)    i64.store offset=16
(;@42fb1 ;)    local.get 2
(;@42fb3 ;)    local.get 0
(;@42fb5 ;)    i64.load offset=16 align=4
(;@42fb8 ;)    i64.store offset=24
(;@42fbb ;)    local.get 2
(;@42fbd ;)    i32.const 32
(;@42fbf ;)    i32.add
(;@42fc0 ;)    call 251
(;@42fc3 ;)    global.get 1
(;@42fc5 ;)    i32.const 211
(;@42fc8 ;)    i32.add
(;@42fc9 ;)    i32.const 1
(;@42fcb ;)    i32.store8
(;@42fce ;)    local.get 2
(;@42fd0 ;)    i32.const 8
(;@42fd2 ;)    i32.add
(;@42fd3 ;)    local.tee 3
(;@42fd5 ;)    i32.load offset=20
(;@42fd8 ;)    local.set 1
(;@42fda ;)    local.get 3
(;@42fdc ;)    local.get 1
(;@42fde ;)    call 253
(;@42fe1 ;)    if ;; label = @1
(;@42fe3 ;)      local.get 1
(;@42fe5 ;)      call 252
(;@42fe8 ;)    end
(;@42fe9 ;)    local.get 1
(;@42feb ;)    i32.const 1
(;@42fed ;)    i32.atomic.rmw.sub offset=68
(;@42ff1 ;)    i32.const 1
(;@42ff3 ;)    i32.eq
(;@42ff4 ;)    if ;; label = @1
(;@42ff6 ;)      local.get 1
(;@42ff8 ;)      i32.const 8
(;@42ffa ;)      i32.add
(;@42ffb ;)      call 230
(;@42ffe ;)    end
(;@42fff ;)    local.get 1
(;@43001 ;)    i32.const 1
(;@43003 ;)    i32.atomic.rmw.sub
(;@43007 ;)    i32.const 1
(;@43009 ;)    i32.eq
(;@4300a ;)    if ;; label = @1
(;@4300c ;)      local.get 1
(;@4300e ;)      call 231
(;@43011 ;)    end
(;@43012 ;)    block ;; label = @1
(;@43014 ;)      local.get 0
(;@43016 ;)      i32.load offset=40
(;@43019 ;)      local.tee 0
(;@4301b ;)      i32.load offset=12
(;@4301e ;)      i32.eqz
(;@4301f ;)      br_if 0 (;@1;)
(;@43021 ;)      local.get 0
(;@43023 ;)      i32.load offset=16
(;@43026 ;)      local.tee 1
(;@43028 ;)      i32.eqz
(;@43029 ;)      br_if 0 (;@1;)
(;@4302b ;)      local.get 0
(;@4302d ;)      i32.load offset=20
(;@43030 ;)      local.tee 3
(;@43032 ;)      i32.load
(;@43035 ;)      local.tee 4
(;@43037 ;)      if ;; label = @2
(;@43039 ;)        local.get 1
(;@4303b ;)        local.get 4
(;@4303d ;)        call_indirect (type 1)
(;@43040 ;)      end
(;@43041 ;)      local.get 3
(;@43043 ;)      i32.load offset=4
(;@43046 ;)      i32.eqz
(;@43047 ;)      br_if 0 (;@1;)
(;@43049 ;)      local.get 1
(;@4304b ;)      call 1273
(;@4304e ;)    end
(;@4304f ;)    local.get 0
(;@43051 ;)    i64.const 1
(;@43053 ;)    i64.store offset=12 align=4
(;@43056 ;)    local.get 0
(;@43058 ;)    i32.const 1
(;@4305a ;)    i32.atomic.rmw.sub
(;@4305e ;)    i32.const 1
(;@43060 ;)    i32.eq
(;@43061 ;)    if ;; label = @1
(;@43063 ;)      local.get 0
(;@43065 ;)      call 232
(;@43068 ;)    end
(;@43069 ;)    local.get 2
(;@4306b ;)    i32.const 48
(;@4306d ;)    i32.add
(;@4306e ;)    global.set 0
(;@43070 ;)  )
(;@43682 ;)  (func (;741;) (type 1) (param i32)
(;@43683 ;)  )
(;@43d5e ;)  (func (;1180;) (type 4) (param i32) (result i32)
(;@43d5f ;)    (local i32 i32 i32 i32 i64 i64)
(;@43d63 ;)    global.get 0
(;@43d65 ;)    i32.const 16
(;@43d67 ;)    i32.sub
(;@43d68 ;)    local.tee 1
(;@43d6a ;)    global.set 0
(;@43d6c ;)    local.get 0
(;@43d6e ;)    i32.load
(;@43d71 ;)    local.tee 4
(;@43d73 ;)    i32.const 1
(;@43d75 ;)    i32.atomic.rmw.add
(;@43d79 ;)    i32.const 0
(;@43d7b ;)    i32.ge_s
(;@43d7c ;)    if ;; label = @1
(;@43d7e ;)      block ;; label = @2
(;@43d80 ;)        block ;; label = @3
(;@43d82 ;)          global.get 1
(;@43d84 ;)          i32.const 168
(;@43d87 ;)          i32.add
(;@43d88 ;)          local.tee 2
(;@43d8a ;)          i32.load
(;@43d8d ;)          i32.eqz
(;@43d8e ;)          if ;; label = @4
(;@43d90 ;)            local.get 4
(;@43d92 ;)            i64.load offset=8
(;@43d95 ;)            local.set 5
(;@43d97 ;)            global.get 1
(;@43d99 ;)            i32.const 176
(;@43d9c ;)            i32.add
(;@43d9d ;)            local.tee 3
(;@43d9f ;)            i64.load
(;@43da2 ;)            local.tee 6
(;@43da4 ;)            i64.eqz
(;@43da5 ;)            br_if 1 (;@3;)
(;@43da7 ;)            local.get 5
(;@43da9 ;)            local.get 6
(;@43dab ;)            i64.eq
(;@43dac ;)            br_if 2 (;@2;)
(;@43dae ;)          end
(;@43daf ;)          local.get 1
(;@43db1 ;)          i32.const 4
(;@43db3 ;)          i32.add
(;@43db4 ;)          local.get 1
(;@43db6 ;)          i32.const 15
(;@43db8 ;)          i32.add
(;@43db9 ;)          i32.const 1109640
(;@43dbe ;)          i32.const 171
(;@43dc1 ;)          call 1142
(;@43dc4 ;)          local.get 1
(;@43dc6 ;)          i32.load8_u offset=4
(;@43dc9 ;)          i32.const 3
(;@43dcb ;)          i32.eq
(;@43dcc ;)          if ;; label = @4
(;@43dce ;)            local.get 1
(;@43dd0 ;)            i32.load offset=8
(;@43dd3 ;)            local.tee 0
(;@43dd5 ;)            local.get 0
(;@43dd7 ;)            i32.load offset=12
(;@43dda ;)            call_indirect (type 1)
(;@43ddd ;)          end
(;@43dde ;)          unreachable
(;@43ddf ;)        end
(;@43de0 ;)        local.get 3
(;@43de2 ;)        local.get 5
(;@43de4 ;)        i64.store
(;@43de7 ;)      end
(;@43de8 ;)      local.get 2
(;@43dea ;)      local.get 4
(;@43dec ;)      i32.const 8
(;@43dee ;)      i32.add
(;@43def ;)      i32.store
(;@43df2 ;)      local.get 0
(;@43df4 ;)      i32.load offset=4
(;@43df7 ;)      local.set 2
(;@43df9 ;)      local.get 0
(;@43dfb ;)      i32.load offset=8
(;@43dfe ;)      local.set 3
(;@43e00 ;)      local.get 4
(;@43e02 ;)      i32.const 1
(;@43e04 ;)      i32.atomic.rmw.sub
(;@43e08 ;)      i32.const 1
(;@43e0a ;)      i32.eq
(;@43e0b ;)      if ;; label = @2
(;@43e0d ;)        local.get 0
(;@43e0f ;)        i32.load
(;@43e12 ;)        call 46
(;@43e14 ;)      end
(;@43e15 ;)      local.get 0
(;@43e17 ;)      call 1273
(;@43e1a ;)      local.get 2
(;@43e1c ;)      local.get 3
(;@43e1e ;)      i32.load offset=12
(;@43e21 ;)      call_indirect (type 1)
(;@43e24 ;)      local.get 3
(;@43e26 ;)      i32.load offset=4
(;@43e29 ;)      if ;; label = @2
(;@43e2b ;)        local.get 2
(;@43e2d ;)        call 1273
(;@43e30 ;)      end
(;@43e31 ;)      local.get 1
(;@43e33 ;)      i32.const 16
(;@43e35 ;)      i32.add
(;@43e36 ;)      global.set 0
(;@43e38 ;)      i32.const 0
(;@43e3a ;)      return
(;@43e3b ;)    end
(;@43e3c ;)    unreachable
(;@43e3d ;)  )
(;@f796c ;)  (func (;185192;) (type 2) (param i32 i32)
(;@f796d ;)    (local i32 i32 i32 i32 i32 i32 i32)
(;@f796f ;)    call 534
(;@f7972 ;)    local.get 1
(;@f7974 ;)    i32.const 1121844
(;@f7979 ;)    i32.load
(;@f797c ;)    i32.add
(;@f797d ;)    i32.load
(;@f7980 ;)    i32.const 0
(;@f7982 ;)    i32.const 1
(;@f7984 ;)    i32.atomic.rmw.sub offset=1121964
(;@f798a ;)    i32.const 1073741825
(;@f7990 ;)    i32.eq
(;@f7991 ;)    if ;; label = @1
(;@f7993 ;)      i32.const 1121964
(;@f7998 ;)      i32.const 1
(;@f799a ;)      memory.atomic.notify
(;@f799e ;)      drop
(;@f799f ;)    end
(;@f79a0 ;)    global.set 7
(;@f79a2 ;)    call 534
(;@f79a5 ;)    local.get 1
(;@f79a7 ;)    i32.const 1121844
(;@f79ac ;)    i32.load
(;@f79af ;)    i32.add
(;@f79b0 ;)    i32.load offset=4
(;@f79b3 ;)    i32.const 0
(;@f79b5 ;)    i32.const 1
(;@f79b7 ;)    i32.atomic.rmw.sub offset=1121964
(;@f79bd ;)    i32.const 1073741825
(;@f79c3 ;)    i32.eq
(;@f79c4 ;)    if ;; label = @1
(;@f79c6 ;)      i32.const 1121964
(;@f79cb ;)      i32.const 1
(;@f79cd ;)      memory.atomic.notify
(;@f79d1 ;)      drop
(;@f79d2 ;)    end
(;@f79d3 ;)    global.set 8
(;@f79d5 ;)    global.get 8
(;@f79d7 ;)    i32.const 884
(;@f79da ;)    i32.add
(;@f79db ;)    local.set 2
(;@f79dd ;)    call 534
(;@f79e0 ;)    local.get 2
(;@f79e2 ;)    i32.const 1121844
(;@f79e7 ;)    i32.load
(;@f79ea ;)    i32.add
(;@f79eb ;)    local.get 0
(;@f79ed ;)    i32.atomic.store offset=20
(;@f79f1 ;)    i32.const 0
(;@f79f3 ;)    i32.const 1
(;@f79f5 ;)    i32.atomic.rmw.sub offset=1121964
(;@f79fb ;)    i32.const 1073741825
(;@f7a01 ;)    i32.eq
(;@f7a02 ;)    if ;; label = @1
(;@f7a04 ;)      i32.const 1121964
(;@f7a09 ;)      i32.const 1
(;@f7a0b ;)      memory.atomic.notify
(;@f7a0f ;)      drop
(;@f7a10 ;)    end
(;@f7a11 ;)    call 534
(;@f7a14 ;)    local.get 1
(;@f7a16 ;)    i32.const 1121844
(;@f7a1b ;)    i32.load
(;@f7a1e ;)    i32.add
(;@f7a1f ;)    local.tee 0
(;@f7a21 ;)    i32.load offset=12
(;@f7a24 ;)    local.get 0
(;@f7a26 ;)    i32.load offset=8
(;@f7a29 ;)    i32.const 0
(;@f7a2b ;)    i32.const 1
(;@f7a2d ;)    i32.atomic.rmw.sub offset=1121964
(;@f7a33 ;)    i32.const 1073741825
(;@f7a39 ;)    i32.eq
(;@f7a3a ;)    if ;; label = @1
(;@f7a3c ;)      i32.const 1121964
(;@f7a41 ;)      i32.const 1
(;@f7a43 ;)      memory.atomic.notify
(;@f7a47 ;)      drop
(;@f7a48 ;)    end
(;@f7a49 ;)    call_indirect 2 (type 4)
(;@f7a4c ;)    local.set 0
(;@f7a4e ;)    block ;; label = @1
(;@f7a50 ;)      global.get 9
(;@f7a52 ;)      br_if 0 (;@1;)
(;@f7a54 ;)      call 534
(;@f7a57 ;)      local.get 2
(;@f7a59 ;)      i32.const 1121844
(;@f7a5e ;)      i32.load
(;@f7a61 ;)      i32.add
(;@f7a62 ;)      i32.const 1
(;@f7a64 ;)      i32.store8 offset=36
(;@f7a67 ;)      local.get 2
(;@f7a69 ;)      i32.const 1121844
(;@f7a6e ;)      i32.load
(;@f7a71 ;)      i32.add
(;@f7a72 ;)      local.get 0
(;@f7a74 ;)      i32.store offset=60
(;@f7a77 ;)      local.get 2
(;@f7a79 ;)      i32.const 1121844
(;@f7a7e ;)      i32.load
(;@f7a81 ;)      i32.add
(;@f7a82 ;)      i32.const 0
(;@f7a84 ;)      i32.store8 offset=37
(;@f7a87 ;)      i32.const 0
(;@f7a89 ;)      i32.const 1
(;@f7a8b ;)      i32.atomic.rmw.sub offset=1121964
(;@f7a91 ;)      i32.const 1073741825
(;@f7a97 ;)      i32.eq
(;@f7a98 ;)      if ;; label = @2
(;@f7a9a ;)        i32.const 1121964
(;@f7a9f ;)        i32.const 1
(;@f7aa1 ;)        memory.atomic.notify
(;@f7aa5 ;)        drop
(;@f7aa6 ;)      end
(;@f7aa7 ;)      loop ;; label = @2
(;@f7aa9 ;)        call 534
(;@f7aac ;)        local.get 2
(;@f7aae ;)        i32.const 1121844
(;@f7ab3 ;)        i32.load
(;@f7ab6 ;)        i32.add
(;@f7ab7 ;)        i32.load offset=64
(;@f7aba ;)        local.set 0
(;@f7abc ;)        i32.const 0
(;@f7abe ;)        i32.const 1
(;@f7ac0 ;)        i32.atomic.rmw.sub offset=1121964
(;@f7ac6 ;)        i32.const 1073741825
(;@f7acc ;)        i32.eq
(;@f7acd ;)        if ;; label = @3
(;@f7acf ;)          i32.const 1121964
(;@f7ad4 ;)          i32.const 1
(;@f7ad6 ;)          memory.atomic.notify
(;@f7ada ;)          drop
(;@f7adb ;)        end
(;@f7adc ;)        local.get 0
(;@f7ade ;)        if ;; label = @3
(;@f7ae0 ;)          call 534
(;@f7ae3 ;)          local.get 2
(;@f7ae5 ;)          i32.const 1121844
(;@f7aea ;)          i32.load
(;@f7aed ;)          local.tee 1
(;@f7aef ;)          i32.add
(;@f7af0 ;)          local.get 0
(;@f7af2 ;)          local.get 1
(;@f7af4 ;)          i32.add
(;@f7af5 ;)          i32.load offset=8
(;@f7af8 ;)          i32.store offset=64
(;@f7afb ;)          local.get 0
(;@f7afd ;)          i32.const 1121844
(;@f7b02 ;)          i32.load
(;@f7b05 ;)          i32.add
(;@f7b06 ;)          local.tee 0
(;@f7b08 ;)          i32.load offset=4
(;@f7b0b ;)          local.get 0
(;@f7b0d ;)          i32.load
(;@f7b10 ;)          i32.const 0
(;@f7b12 ;)          i32.const 1
(;@f7b14 ;)          i32.atomic.rmw.sub offset=1121964
(;@f7b1a ;)          i32.const 1073741825
(;@f7b20 ;)          i32.eq
(;@f7b21 ;)          if ;; label = @4
(;@f7b23 ;)            i32.const 1121964
(;@f7b28 ;)            i32.const 1
(;@f7b2a ;)            memory.atomic.notify
(;@f7b2e ;)            drop
(;@f7b2f ;)          end
(;@f7b30 ;)          call_indirect 2 (type 1)
(;@f7b33 ;)          global.get 9
(;@f7b35 ;)          br_if 2 (;@1;)
(;@f7b37 ;)          br 1 (;@2;)
(;@f7b39 ;)        end
(;@f7b3a ;)      end
(;@f7b3b ;)      global.get 8
(;@f7b3d ;)      i32.const 884
(;@f7b40 ;)      i32.add
(;@f7b41 ;)      local.tee 1
(;@f7b43 ;)      call 534
(;@f7b46 ;)      i32.const 1121844
(;@f7b4b ;)      i32.load
(;@f7b4e ;)      i32.add
(;@f7b4f ;)      i32.load8_u offset=38
(;@f7b52 ;)      i32.const 1
(;@f7b54 ;)      i32.and
(;@f7b55 ;)      i32.eqz
(;@f7b56 ;)      local.set 0
(;@f7b58 ;)      i32.const 0
(;@f7b5a ;)      i32.const 1
(;@f7b5c ;)      i32.atomic.rmw.sub offset=1121964
(;@f7b62 ;)      i32.const 1073741825
(;@f7b68 ;)      i32.eq
(;@f7b69 ;)      if ;; label = @2
(;@f7b6b ;)        i32.const 1121964
(;@f7b70 ;)        i32.const 1
(;@f7b72 ;)        memory.atomic.notify
(;@f7b76 ;)        drop
(;@f7b77 ;)      end
(;@f7b78 ;)      block ;; label = @2
(;@f7b7a ;)        local.get 0
(;@f7b7c ;)        br_if 0 (;@2;)
(;@f7b7e ;)        loop ;; label = @3
(;@f7b80 ;)          call 185188
(;@f7b84 ;)          global.get 9
(;@f7b86 ;)          br_if 2 (;@1;)
(;@f7b88 ;)          call 534
(;@f7b8b ;)          local.get 1
(;@f7b8d ;)          i32.const 1121844
(;@f7b92 ;)          i32.load
(;@f7b95 ;)          i32.add
(;@f7b96 ;)          local.tee 0
(;@f7b98 ;)          local.get 0
(;@f7b9a ;)          i32.load8_u offset=38
(;@f7b9d ;)          i32.const 254
(;@f7ba0 ;)          i32.and
(;@f7ba1 ;)          i32.store8 offset=38
(;@f7ba4 ;)          i32.const 0
(;@f7ba6 ;)          local.set 0
(;@f7ba8 ;)          i32.const 0
(;@f7baa ;)          i32.const 1
(;@f7bac ;)          i32.atomic.rmw.sub offset=1121964
(;@f7bb2 ;)          i32.const 1073741825
(;@f7bb8 ;)          i32.eq
(;@f7bb9 ;)          if ;; label = @4
(;@f7bbb ;)            i32.const 1121964
(;@f7bc0 ;)            i32.const 1
(;@f7bc2 ;)            memory.atomic.notify
(;@f7bc6 ;)            drop
(;@f7bc7 ;)          end
(;@f7bc8 ;)          loop ;; label = @4
(;@f7bca ;)            call 534
(;@f7bcd ;)            i32.const 1121844
(;@f7bd2 ;)            i32.load
(;@f7bd5 ;)            local.tee 5
(;@f7bd7 ;)            local.get 0
(;@f7bd9 ;)            i32.const 26082992
(;@f7bde ;)            i32.add
(;@f7bdf ;)            i32.add
(;@f7be0 ;)            i32.load
(;@f7be3 ;)            local.set 6
(;@f7be5 ;)            local.get 1
(;@f7be7 ;)            local.get 5
(;@f7be9 ;)            i32.add
(;@f7bea ;)            i32.load offset=68
(;@f7bed ;)            local.get 0
(;@f7bef ;)            i32.add
(;@f7bf0 ;)            local.tee 7
(;@f7bf2 ;)            local.get 5
(;@f7bf4 ;)            i32.add
(;@f7bf5 ;)            i32.load
(;@f7bf8 ;)            local.set 4
(;@f7bfa ;)            local.get 5
(;@f7bfc ;)            local.get 7
(;@f7bfe ;)            i32.add
(;@f7bff ;)            i32.const 0
(;@f7c01 ;)            i32.store
(;@f7c04 ;)            i32.const 0
(;@f7c06 ;)            i32.const 1
(;@f7c08 ;)            i32.atomic.rmw.sub offset=1121964
(;@f7c0e ;)            i32.const 1073741825
(;@f7c14 ;)            i32.eq
(;@f7c15 ;)            if ;; label = @5
(;@f7c17 ;)              i32.const 1121964
(;@f7c1c ;)              i32.const 1
(;@f7c1e ;)              memory.atomic.notify
(;@f7c22 ;)              drop
(;@f7c23 ;)            end
(;@f7c24 ;)            local.get 4
(;@f7c26 ;)            i32.eqz
(;@f7c27 ;)            local.get 6
(;@f7c29 ;)            i32.eqz
(;@f7c2a ;)            i32.or
(;@f7c2b ;)            local.get 6
(;@f7c2d ;)            i32.const 68922
(;@f7c31 ;)            i32.eq
(;@f7c32 ;)            i32.or
(;@f7c33 ;)            i32.eqz
(;@f7c34 ;)            if ;; label = @5
(;@f7c36 ;)              call 185190
(;@f7c3a ;)              global.get 9
(;@f7c3c ;)              br_if 4 (;@1;)
(;@f7c3e ;)              local.get 4
(;@f7c40 ;)              local.get 6
(;@f7c42 ;)              call_indirect 2 (type 1)
(;@f7c45 ;)              global.get 9
(;@f7c47 ;)              br_if 4 (;@1;)
(;@f7c49 ;)              call 185188
(;@f7c4d ;)              global.get 9
(;@f7c4f ;)              br_if 4 (;@1;)
(;@f7c51 ;)            end
(;@f7c52 ;)            local.get 0
(;@f7c54 ;)            i32.const 4
(;@f7c56 ;)            i32.add
(;@f7c57 ;)            local.tee 0
(;@f7c59 ;)            i32.const 512
(;@f7c5c ;)            i32.ne
(;@f7c5d ;)            br_if 0 (;@4;)
(;@f7c5f ;)          end
(;@f7c60 ;)          call 185190
(;@f7c64 ;)          global.get 9
(;@f7c66 ;)          br_if 2 (;@1;)
(;@f7c68 ;)          call 534
(;@f7c6b ;)          local.get 1
(;@f7c6d ;)          i32.const 1121844
(;@f7c72 ;)          i32.load
(;@f7c75 ;)          i32.add
(;@f7c76 ;)          i32.load8_u offset=38
(;@f7c79 ;)          i32.const 1
(;@f7c7b ;)          i32.and
(;@f7c7c ;)          i32.eqz
(;@f7c7d ;)          i32.const 0
(;@f7c7f ;)          i32.const 1
(;@f7c81 ;)          i32.atomic.rmw.sub offset=1121964
(;@f7c87 ;)          i32.const 1073741825
(;@f7c8d ;)          i32.eq
(;@f7c8e ;)          if ;; label = @4
(;@f7c90 ;)            i32.const 1121964
(;@f7c95 ;)            i32.const 1
(;@f7c97 ;)            memory.atomic.notify
(;@f7c9b ;)            drop
(;@f7c9c ;)          end
(;@f7c9d ;)          br_if 1 (;@2;)
(;@f7c9f ;)          local.get 3
(;@f7ca1 ;)          i32.const 3
(;@f7ca3 ;)          i32.lt_u
(;@f7ca4 ;)          local.get 3
(;@f7ca6 ;)          i32.const 1
(;@f7ca8 ;)          i32.add
(;@f7ca9 ;)          local.set 3
(;@f7cab ;)          br_if 0 (;@3;)
(;@f7cad ;)        end
(;@f7cae ;)      end
(;@f7caf ;)      call 534
(;@f7cb2 ;)      local.get 2
(;@f7cb4 ;)      i32.const 1121844
(;@f7cb9 ;)      i32.load
(;@f7cbc ;)      i32.add
(;@f7cbd ;)      i32.const 2
(;@f7cbf ;)      i32.const 1
(;@f7cc1 ;)      i32.atomic.rmw.cmpxchg offset=28
(;@f7cc5 ;)      local.set 5
(;@f7cc7 ;)      i32.const 0
(;@f7cc9 ;)      i32.const 1
(;@f7ccb ;)      i32.atomic.rmw.sub offset=1121964
(;@f7cd1 ;)      i32.const 1073741825
(;@f7cd7 ;)      i32.eq
(;@f7cd8 ;)      if ;; label = @2
(;@f7cda ;)        i32.const 1121964
(;@f7cdf ;)        i32.const 1
(;@f7ce1 ;)        memory.atomic.notify
(;@f7ce5 ;)        drop
(;@f7ce6 ;)      end
(;@f7ce7 ;)      local.get 2
(;@f7ce9 ;)      i32.const 96
(;@f7cec ;)      i32.add
(;@f7ced ;)      local.tee 6
(;@f7cef ;)      call 185169
(;@f7cf3 ;)      global.get 9
(;@f7cf5 ;)      br_if 0 (;@1;)
(;@f7cf7 ;)      call 534
(;@f7cfa ;)      local.get 2
(;@f7cfc ;)      i32.const 1121844
(;@f7d01 ;)      i32.load
(;@f7d04 ;)      local.tee 0
(;@f7d06 ;)      i32.add
(;@f7d07 ;)      i32.load offset=20
(;@f7d0a ;)      local.tee 1
(;@f7d0c ;)      local.get 0
(;@f7d0e ;)      i32.const 26082412
(;@f7d13 ;)      i32.add
(;@f7d14 ;)      i32.load
(;@f7d17 ;)      i32.ne
(;@f7d18 ;)      local.set 0
(;@f7d1a ;)      i32.const 0
(;@f7d1c ;)      i32.const 1
(;@f7d1e ;)      i32.atomic.rmw.sub offset=1121964
(;@f7d24 ;)      i32.const 1073741825
(;@f7d2a ;)      i32.eq
(;@f7d2b ;)      if ;; label = @2
(;@f7d2d ;)        i32.const 1121964
(;@f7d32 ;)        i32.const 1
(;@f7d34 ;)        memory.atomic.notify
(;@f7d38 ;)        drop
(;@f7d39 ;)      end
(;@f7d3a ;)      block ;; label = @2
(;@f7d3c ;)        local.get 0
(;@f7d3e ;)        if ;; label = @3
(;@f7d40 ;)          call 534
(;@f7d43 ;)          i32.const 1121844
(;@f7d48 ;)          i32.load
(;@f7d4b ;)          i32.const 0
(;@f7d4d ;)          local.get 1
(;@f7d4f ;)          i32.atomic.rmw.cmpxchg offset=26082412
(;@f7d56 ;)          local.set 0
(;@f7d58 ;)          i32.const 0
(;@f7d5a ;)          i32.const 1
(;@f7d5c ;)          i32.atomic.rmw.sub offset=1121964
(;@f7d62 ;)          i32.const 1073741825
(;@f7d68 ;)          i32.eq
(;@f7d69 ;)          if ;; label = @4
(;@f7d6b ;)            i32.const 1121964
(;@f7d70 ;)            i32.const 1
(;@f7d72 ;)            memory.atomic.notify
(;@f7d76 ;)            drop
(;@f7d77 ;)          end
(;@f7d78 ;)          local.get 0
(;@f7d7a ;)          i32.eqz
(;@f7d7b ;)          br_if 1 (;@2;)
(;@f7d7d ;)          loop ;; label = @4
(;@f7d7f ;)            i32.const 26082412
(;@f7d84 ;)            i32.const 26082420
(;@f7d89 ;)            local.get 0
(;@f7d8b ;)            call 185172
(;@f7d8f ;)            global.get 9
(;@f7d91 ;)            br_if 3 (;@1;)
(;@f7d93 ;)            call 534
(;@f7d96 ;)            i32.const 1121844
(;@f7d9b ;)            i32.load
(;@f7d9e ;)            i32.const 0
(;@f7da0 ;)            local.get 1
(;@f7da2 ;)            i32.atomic.rmw.cmpxchg offset=26082412
(;@f7da9 ;)            local.set 0
(;@f7dab ;)            i32.const 0
(;@f7dad ;)            i32.const 1
(;@f7daf ;)            i32.atomic.rmw.sub offset=1121964
(;@f7db5 ;)            i32.const 1073741825
(;@f7dbb ;)            i32.eq
(;@f7dbc ;)            if ;; label = @5
(;@f7dbe ;)              i32.const 1121964
(;@f7dc3 ;)              i32.const 1
(;@f7dc5 ;)              memory.atomic.notify
(;@f7dc9 ;)              drop
(;@f7dca ;)            end
(;@f7dcb ;)            local.get 0
(;@f7dcd ;)            br_if 0 (;@4;)
(;@f7dcf ;)          end
(;@f7dd0 ;)          br 1 (;@2;)
(;@f7dd2 ;)        end
(;@f7dd3 ;)        call 534
(;@f7dd6 ;)        i32.const 1121844
(;@f7ddb ;)        i32.load
(;@f7dde ;)        i32.const 26082416
(;@f7de3 ;)        i32.add
(;@f7de4 ;)        local.tee 0
(;@f7de6 ;)        local.get 0
(;@f7de8 ;)        i32.load
(;@f7deb ;)        i32.const 1
(;@f7ded ;)        i32.add
(;@f7dee ;)        i32.store
(;@f7df1 ;)        i32.const 0
(;@f7df3 ;)        i32.const 1
(;@f7df5 ;)        i32.atomic.rmw.sub offset=1121964
(;@f7dfb ;)        i32.const 1073741825
(;@f7e01 ;)        i32.eq
(;@f7e02 ;)        if ;; label = @3
(;@f7e04 ;)          i32.const 1121964
(;@f7e09 ;)          i32.const 1
(;@f7e0b ;)          memory.atomic.notify
(;@f7e0f ;)          drop
(;@f7e10 ;)        end
(;@f7e11 ;)      end
(;@f7e12 ;)      local.get 2
(;@f7e14 ;)      i32.const 28
(;@f7e16 ;)      i32.add
(;@f7e17 ;)      local.set 1
(;@f7e19 ;)      call 534
(;@f7e1c ;)      local.get 2
(;@f7e1e ;)      local.get 2
(;@f7e20 ;)      i32.const 1121844
(;@f7e25 ;)      i32.load
(;@f7e28 ;)      i32.add
(;@f7e29 ;)      i32.load offset=8
(;@f7e2c ;)      i32.ne
(;@f7e2d ;)      local.set 0
(;@f7e2f ;)      i32.const 0
(;@f7e31 ;)      i32.const 1
(;@f7e33 ;)      i32.atomic.rmw.sub offset=1121964
(;@f7e39 ;)      i32.const 1073741825
(;@f7e3f ;)      i32.eq
(;@f7e40 ;)      if ;; label = @2
(;@f7e42 ;)        i32.const 1121964
(;@f7e47 ;)        i32.const 1
(;@f7e49 ;)        memory.atomic.notify
(;@f7e4d ;)        drop
(;@f7e4e ;)      end
(;@f7e4f ;)      block ;; label = @2
(;@f7e51 ;)        local.get 0
(;@f7e53 ;)        if ;; label = @3
(;@f7e55 ;)          call 534
(;@f7e58 ;)          local.get 2
(;@f7e5a ;)          i32.const 1121844
(;@f7e5f ;)          i32.load
(;@f7e62 ;)          i32.add
(;@f7e63 ;)          i32.load offset=72
(;@f7e66 ;)          local.tee 0
(;@f7e68 ;)          i32.eqz
(;@f7e69 ;)          local.set 4
(;@f7e6b ;)          i32.const 0
(;@f7e6d ;)          i32.const 1
(;@f7e6f ;)          i32.atomic.rmw.sub offset=1121964
(;@f7e75 ;)          i32.const 1073741825
(;@f7e7b ;)          i32.eq
(;@f7e7c ;)          if ;; label = @4
(;@f7e7e ;)            i32.const 1121964
(;@f7e83 ;)            i32.const 1
(;@f7e85 ;)            memory.atomic.notify
(;@f7e89 ;)            drop
(;@f7e8a ;)          end
(;@f7e8b ;)          block ;; label = @4
(;@f7e8d ;)            local.get 4
(;@f7e8f ;)            br_if 0 (;@4;)
(;@f7e91 ;)            local.get 2
(;@f7e93 ;)            i32.const 72
(;@f7e96 ;)            i32.add
(;@f7e97 ;)            local.tee 4
(;@f7e99 ;)            local.get 0
(;@f7e9b ;)            i32.eq
(;@f7e9c ;)            br_if 0 (;@4;)
(;@f7e9e ;)            loop ;; label = @5
(;@f7ea0 ;)              call 534
(;@f7ea3 ;)              i32.const 1121844
(;@f7ea8 ;)              i32.load
(;@f7eab ;)              local.tee 3
(;@f7ead ;)              local.get 0
(;@f7eaf ;)              i32.const 8
(;@f7eb1 ;)              i32.sub
(;@f7eb2 ;)              i32.add
(;@f7eb3 ;)              i32.load
(;@f7eb6 ;)              local.get 2
(;@f7eb8 ;)              local.get 3
(;@f7eba ;)              i32.add
(;@f7ebb ;)              local.get 0
(;@f7ebd ;)              i32.store offset=80
(;@f7ec0 ;)              local.get 2
(;@f7ec2 ;)              i32.const 1121844
(;@f7ec7 ;)              i32.load
(;@f7eca ;)              i32.add
(;@f7ecb ;)              local.get 0
(;@f7ecd ;)              i32.const 1121844
(;@f7ed2 ;)              i32.load
(;@f7ed5 ;)              i32.add
(;@f7ed6 ;)              i32.load
(;@f7ed9 ;)              i32.store offset=72
(;@f7edc ;)              local.get 0
(;@f7ede ;)              i32.const 12
(;@f7ee0 ;)              i32.sub
(;@f7ee1 ;)              local.set 0
(;@f7ee3 ;)              i32.const 0
(;@f7ee5 ;)              i32.const 1
(;@f7ee7 ;)              i32.atomic.rmw.sub offset=1121964
(;@f7eed ;)              i32.const 1073741825
(;@f7ef3 ;)              i32.eq
(;@f7ef4 ;)              if ;; label = @6
(;@f7ef6 ;)                i32.const 1121964
(;@f7efb ;)                i32.const 1
(;@f7efd ;)                memory.atomic.notify
(;@f7f01 ;)                drop
(;@f7f02 ;)              end
(;@f7f03 ;)              loop ;; label = @6
(;@f7f05 ;)                call 534
(;@f7f08 ;)                local.get 0
(;@f7f0a ;)                i32.const 1121844
(;@f7f0f ;)                i32.load
(;@f7f12 ;)                i32.add
(;@f7f13 ;)                i32.load
(;@f7f16 ;)                local.tee 3
(;@f7f18 ;)                i32.const 0
(;@f7f1a ;)                i32.const 1
(;@f7f1c ;)                i32.atomic.rmw.sub offset=1121964
(;@f7f22 ;)                i32.const 1073741825
(;@f7f28 ;)                i32.eq
(;@f7f29 ;)                if ;; label = @7
(;@f7f2b ;)                  i32.const 1121964
(;@f7f30 ;)                  i32.const 1
(;@f7f32 ;)                  memory.atomic.notify
(;@f7f36 ;)                  drop
(;@f7f37 ;)                end
(;@f7f38 ;)                call 534
(;@f7f3b ;)                local.get 0
(;@f7f3d ;)                i32.const 1121844
(;@f7f42 ;)                i32.load
(;@f7f45 ;)                i32.add
(;@f7f46 ;)                local.get 3
(;@f7f48 ;)                i32.const 1073741824
(;@f7f4e ;)                i32.atomic.rmw.cmpxchg
(;@f7f52 ;)                i32.const 0
(;@f7f54 ;)                i32.const 1
(;@f7f56 ;)                i32.atomic.rmw.sub offset=1121964
(;@f7f5c ;)                i32.const 1073741825
(;@f7f62 ;)                i32.eq
(;@f7f63 ;)                if ;; label = @7
(;@f7f65 ;)                  i32.const 1121964
(;@f7f6a ;)                  i32.const 1
(;@f7f6c ;)                  memory.atomic.notify
(;@f7f70 ;)                  drop
(;@f7f71 ;)                end
(;@f7f72 ;)                i32.ne
(;@f7f73 ;)                br_if 0 (;@6;)
(;@f7f75 ;)              end
(;@f7f76 ;)              call 534
(;@f7f79 ;)              local.get 2
(;@f7f7b ;)              i32.const 1121844
(;@f7f80 ;)              i32.load
(;@f7f83 ;)              i32.add
(;@f7f84 ;)              i32.const 0
(;@f7f86 ;)              i32.store offset=80
(;@f7f89 ;)              i32.eqz
(;@f7f8a ;)              local.get 3
(;@f7f8c ;)              i32.const 0
(;@f7f8e ;)              i32.ge_s
(;@f7f8f ;)              i32.and
(;@f7f90 ;)              i32.eqz
(;@f7f91 ;)              i32.const 0
(;@f7f93 ;)              i32.const 1
(;@f7f95 ;)              i32.atomic.rmw.sub offset=1121964
(;@f7f9b ;)              i32.const 1073741825
(;@f7fa1 ;)              i32.eq
(;@f7fa2 ;)              if ;; label = @6
(;@f7fa4 ;)                i32.const 1121964
(;@f7fa9 ;)                i32.const 1
(;@f7fab ;)                memory.atomic.notify
(;@f7faf ;)                drop
(;@f7fb0 ;)              end
(;@f7fb1 ;)              if ;; label = @6
(;@f7fb3 ;)                local.get 0
(;@f7fb5 ;)                i32.const 1
(;@f7fb7 ;)                call 188436
(;@f7fbb ;)              end
(;@f7fbc ;)              call 534
(;@f7fbf ;)              local.get 4
(;@f7fc1 ;)              i32.const 1121844
(;@f7fc6 ;)              i32.load
(;@f7fc9 ;)              i32.add
(;@f7fca ;)              i32.load
(;@f7fcd ;)              local.tee 0
(;@f7fcf ;)              i32.eqz
(;@f7fd0 ;)              i32.const 0
(;@f7fd2 ;)              i32.const 1
(;@f7fd4 ;)              i32.atomic.rmw.sub offset=1121964
(;@f7fda ;)              i32.const 1073741825
(;@f7fe0 ;)              i32.eq
(;@f7fe1 ;)              if ;; label = @6
(;@f7fe3 ;)                i32.const 1121964
(;@f7fe8 ;)                i32.const 1
(;@f7fea ;)                memory.atomic.notify
(;@f7fee ;)                drop
(;@f7fef ;)              end
(;@f7ff0 ;)              br_if 1 (;@4;)
(;@f7ff2 ;)              local.get 0
(;@f7ff4 ;)              local.get 4
(;@f7ff6 ;)              i32.ne
(;@f7ff7 ;)              br_if 0 (;@5;)
(;@f7ff9 ;)            end
(;@f7ffa ;)          end
(;@f7ffb ;)          call 534
(;@f7ffe ;)          i32.const 1121844
(;@f8003 ;)          i32.load
(;@f8006 ;)          i32.const 26080272
(;@f800b ;)          i32.add
(;@f800c ;)          local.tee 0
(;@f800e ;)          local.get 0
(;@f8010 ;)          i32.load
(;@f8013 ;)          i32.const 1
(;@f8015 ;)          i32.sub
(;@f8016 ;)          local.tee 0
(;@f8018 ;)          i32.store
(;@f801b ;)          i32.const 0
(;@f801d ;)          i32.const 1
(;@f801f ;)          i32.atomic.rmw.sub offset=1121964
(;@f8025 ;)          i32.const 1073741825
(;@f802b ;)          i32.eq
(;@f802c ;)          if ;; label = @4
(;@f802e ;)            i32.const 1121964
(;@f8033 ;)            i32.const 1
(;@f8035 ;)            memory.atomic.notify
(;@f8039 ;)            drop
(;@f803a ;)          end
(;@f803b ;)          local.get 0
(;@f803d ;)          i32.eqz
(;@f803e ;)          if ;; label = @4
(;@f8040 ;)            call 534
(;@f8043 ;)            i32.const 1121844
(;@f8048 ;)            i32.load
(;@f804b ;)            i32.const 26080269
(;@f8050 ;)            i32.add
(;@f8051 ;)            i32.const 255
(;@f8054 ;)            i32.store8
(;@f8057 ;)            i32.const 0
(;@f8059 ;)            i32.const 1
(;@f805b ;)            i32.atomic.rmw.sub offset=1121964
(;@f8061 ;)            i32.const 1073741825
(;@f8067 ;)            i32.eq
(;@f8068 ;)            if ;; label = @5
(;@f806a ;)              i32.const 1121964
(;@f806f ;)              i32.const 1
(;@f8071 ;)              memory.atomic.notify
(;@f8075 ;)              drop
(;@f8076 ;)            end
(;@f8077 ;)          end
(;@f8078 ;)          call 534
(;@f807b ;)          i32.const 1121844
(;@f8080 ;)          i32.load
(;@f8083 ;)          local.tee 0
(;@f8085 ;)          local.get 0
(;@f8087 ;)          local.get 2
(;@f8089 ;)          i32.add
(;@f808a ;)          local.tee 0
(;@f808c ;)          i32.load offset=4
(;@f808f ;)          local.tee 4
(;@f8091 ;)          i32.add
(;@f8092 ;)          local.get 0
(;@f8094 ;)          i32.load offset=8
(;@f8097 ;)          local.tee 0
(;@f8099 ;)          i32.store offset=8
(;@f809c ;)          local.get 0
(;@f809e ;)          i32.const 1121844
(;@f80a3 ;)          i32.load
(;@f80a6 ;)          i32.add
(;@f80a7 ;)          local.get 4
(;@f80a9 ;)          i32.store offset=4
(;@f80ac ;)          local.get 2
(;@f80ae ;)          i32.const 1121844
(;@f80b3 ;)          i32.load
(;@f80b6 ;)          i32.add
(;@f80b7 ;)          local.get 2
(;@f80b9 ;)          i32.store offset=8
(;@f80bc ;)          local.get 2
(;@f80be ;)          i32.const 1121844
(;@f80c3 ;)          i32.load
(;@f80c6 ;)          i32.add
(;@f80c7 ;)          local.get 2
(;@f80c9 ;)          i32.store offset=4
(;@f80cc ;)          i32.const 0
(;@f80ce ;)          i32.const 1
(;@f80d0 ;)          i32.atomic.rmw.sub offset=1121964
(;@f80d6 ;)          i32.const 1073741825
(;@f80dc ;)          i32.eq
(;@f80dd ;)          if ;; label = @4
(;@f80df ;)            i32.const 1121964
(;@f80e4 ;)            i32.const 1
(;@f80e6 ;)            memory.atomic.notify
(;@f80ea ;)            drop
(;@f80eb ;)          end
(;@f80ec ;)          block ;; label = @4
(;@f80ee ;)            local.get 5
(;@f80f0 ;)            i32.const 3
(;@f80f2 ;)            i32.ne
(;@f80f3 ;)            br_if 0 (;@4;)
(;@f80f5 ;)            call 534
(;@f80f8 ;)            local.get 2
(;@f80fa ;)            i32.const 1121844
(;@f80ff ;)            i32.load
(;@f8102 ;)            i32.add
(;@f8103 ;)            i32.load offset=40
(;@f8106 ;)            i32.eqz
(;@f8107 ;)            i32.const 0
(;@f8109 ;)            i32.const 1
(;@f810b ;)            i32.atomic.rmw.sub offset=1121964
(;@f8111 ;)            i32.const 1073741825
(;@f8117 ;)            i32.eq
(;@f8118 ;)            if ;; label = @5
(;@f811a ;)              i32.const 1121964
(;@f811f ;)              i32.const 1
(;@f8121 ;)              memory.atomic.notify
(;@f8125 ;)              drop
(;@f8126 ;)            end
(;@f8127 ;)            br_if 0 (;@4;)
(;@f8129 ;)            call 534
(;@f812c ;)            i32.const 1121844
(;@f8131 ;)            i32.load
(;@f8134 ;)            i32.const 26082424
(;@f8139 ;)            i32.add
(;@f813a ;)            i32.load
(;@f813d ;)            i32.const 0
(;@f813f ;)            i32.const 1
(;@f8141 ;)            i32.atomic.rmw.sub offset=1121964
(;@f8147 ;)            i32.const 1073741825
(;@f814d ;)            i32.eq
(;@f814e ;)            if ;; label = @5
(;@f8150 ;)              i32.const 1121964
(;@f8155 ;)              i32.const 1
(;@f8157 ;)              memory.atomic.notify
(;@f815b ;)              drop
(;@f815c ;)            end
(;@f815d ;)            call 185043
(;@f8161 ;)            global.get 9
(;@f8163 ;)            br_if 3 (;@1;)
(;@f8165 ;)            call 534
(;@f8168 ;)            i32.const 1121844
(;@f816d ;)            i32.load
(;@f8170 ;)            local.tee 0
(;@f8172 ;)            i32.const 26082424
(;@f8177 ;)            i32.add
(;@f8178 ;)            local.get 0
(;@f817a ;)            local.get 2
(;@f817c ;)            i32.add
(;@f817d ;)            i32.load offset=40
(;@f8180 ;)            i32.store
(;@f8183 ;)            i32.const 0
(;@f8185 ;)            i32.const 1
(;@f8187 ;)            i32.atomic.rmw.sub offset=1121964
(;@f818d ;)            i32.const 1073741825
(;@f8193 ;)            i32.eq
(;@f8194 ;)            if ;; label = @5
(;@f8196 ;)              i32.const 1121964
(;@f819b ;)              i32.const 1
(;@f819d ;)              memory.atomic.notify
(;@f81a1 ;)              drop
(;@f81a2 ;)            end
(;@f81a3 ;)            br 2 (;@2;)
(;@f81a5 ;)          end
(;@f81a6 ;)          loop ;; label = @4
(;@f81a8 ;)            call 534
(;@f81ab ;)            local.get 1
(;@f81ad ;)            i32.const 1121844
(;@f81b2 ;)            i32.load
(;@f81b5 ;)            i32.add
(;@f81b6 ;)            i32.load
(;@f81b9 ;)            local.tee 0
(;@f81bb ;)            i32.const 0
(;@f81bd ;)            i32.const 1
(;@f81bf ;)            i32.atomic.rmw.sub offset=1121964
(;@f81c5 ;)            i32.const 1073741825
(;@f81cb ;)            i32.eq
(;@f81cc ;)            if ;; label = @5
(;@f81ce ;)              i32.const 1121964
(;@f81d3 ;)              i32.const 1
(;@f81d5 ;)              memory.atomic.notify
(;@f81d9 ;)              drop
(;@f81da ;)            end
(;@f81db ;)            call 534
(;@f81de ;)            local.get 1
(;@f81e0 ;)            i32.const 1121844
(;@f81e5 ;)            i32.load
(;@f81e8 ;)            i32.add
(;@f81e9 ;)            local.get 0
(;@f81eb ;)            i32.const 0
(;@f81ed ;)            i32.atomic.rmw.cmpxchg
(;@f81f1 ;)            i32.const 0
(;@f81f3 ;)            i32.const 1
(;@f81f5 ;)            i32.atomic.rmw.sub offset=1121964
(;@f81fb ;)            i32.const 1073741825
(;@f8201 ;)            i32.eq
(;@f8202 ;)            if ;; label = @5
(;@f8204 ;)              i32.const 1121964
(;@f8209 ;)              i32.const 1
(;@f820b ;)              memory.atomic.notify
(;@f820f ;)              drop
(;@f8210 ;)            end
(;@f8211 ;)            i32.ne
(;@f8212 ;)            br_if 0 (;@4;)
(;@f8214 ;)          end
(;@f8215 ;)          local.get 1
(;@f8217 ;)          i32.const 1
(;@f8219 ;)          call 188436
(;@f821d ;)          call 534
(;@f8220 ;)          local.get 2
(;@f8222 ;)          i32.const 1121844
(;@f8227 ;)          i32.load
(;@f822a ;)          i32.add
(;@f822b ;)          i32.const 0
(;@f822d ;)          i32.store offset=20
(;@f8230 ;)          i32.const 0
(;@f8232 ;)          i32.const 1
(;@f8234 ;)          i32.atomic.rmw.sub offset=1121964
(;@f823a ;)          i32.const 1073741825
(;@f8240 ;)          i32.eq
(;@f8241 ;)          if ;; label = @4
(;@f8243 ;)            i32.const 1121964
(;@f8248 ;)            i32.const 1
(;@f824a ;)            memory.atomic.notify
(;@f824e ;)            drop
(;@f824f ;)          end
(;@f8250 ;)          local.get 6
(;@f8252 ;)          call 185170
(;@f8256 ;)          global.get 9
(;@f8258 ;)          br_if 2 (;@1;)
(;@f825a ;)          br 1 (;@2;)
(;@f825c ;)        end
(;@f825d ;)        call 534
(;@f8260 ;)        i32.const 1121844
(;@f8265 ;)        i32.load
(;@f8268 ;)        i32.const 26082416
(;@f826d ;)        i32.add
(;@f826e ;)        i32.load
(;@f8271 ;)        local.set 0
(;@f8273 ;)        i32.const 0
(;@f8275 ;)        i32.const 1
(;@f8277 ;)        i32.atomic.rmw.sub offset=1121964
(;@f827d ;)        i32.const 1073741825
(;@f8283 ;)        i32.eq
(;@f8284 ;)        if ;; label = @3
(;@f8286 ;)          i32.const 1121964
(;@f828b ;)          i32.const 1
(;@f828d ;)          memory.atomic.notify
(;@f8291 ;)          drop
(;@f8292 ;)        end
(;@f8293 ;)        block ;; label = @3
(;@f8295 ;)          local.get 0
(;@f8297 ;)          if ;; label = @4
(;@f8299 ;)            local.get 0
(;@f829b ;)            i32.const 1
(;@f829d ;)            i32.sub
(;@f829e ;)            local.set 0
(;@f82a0 ;)            call 534
(;@f82a3 ;)            i32.const 1121844
(;@f82a8 ;)            i32.load
(;@f82ab ;)            i32.const 26082416
(;@f82b0 ;)            i32.add
(;@f82b1 ;)            local.get 0
(;@f82b3 ;)            i32.store
(;@f82b6 ;)            i32.const 0
(;@f82b8 ;)            i32.const 1
(;@f82ba ;)            i32.atomic.rmw.sub offset=1121964
(;@f82c0 ;)            i32.const 1073741825
(;@f82c6 ;)            i32.eq
(;@f82c7 ;)            if ;; label = @5
(;@f82c9 ;)              i32.const 1121964
(;@f82ce ;)              i32.const 1
(;@f82d0 ;)              memory.atomic.notify
(;@f82d4 ;)              drop
(;@f82d5 ;)            end
(;@f82d6 ;)            br 1 (;@3;)
(;@f82d8 ;)          end
(;@f82d9 ;)          loop ;; label = @4
(;@f82db ;)            call 534
(;@f82de ;)            i32.const 1121844
(;@f82e3 ;)            i32.load
(;@f82e6 ;)            i32.const 26082412
(;@f82eb ;)            i32.add
(;@f82ec ;)            i32.load
(;@f82ef ;)            local.tee 0
(;@f82f1 ;)            i32.const 0
(;@f82f3 ;)            i32.const 1
(;@f82f5 ;)            i32.atomic.rmw.sub offset=1121964
(;@f82fb ;)            i32.const 1073741825
(;@f8301 ;)            i32.eq
(;@f8302 ;)            if ;; label = @5
(;@f8304 ;)              i32.const 1121964
(;@f8309 ;)              i32.const 1
(;@f830b ;)              memory.atomic.notify
(;@f830f ;)              drop
(;@f8310 ;)            end
(;@f8311 ;)            call 534
(;@f8314 ;)            i32.const 1121844
(;@f8319 ;)            i32.load
(;@f831c ;)            local.get 0
(;@f831e ;)            i32.const 0
(;@f8320 ;)            i32.atomic.rmw.cmpxchg offset=26082412
(;@f8327 ;)            i32.const 0
(;@f8329 ;)            i32.const 1
(;@f832b ;)            i32.atomic.rmw.sub offset=1121964
(;@f8331 ;)            i32.const 1073741825
(;@f8337 ;)            i32.eq
(;@f8338 ;)            if ;; label = @5
(;@f833a ;)              i32.const 1121964
(;@f833f ;)              i32.const 1
(;@f8341 ;)              memory.atomic.notify
(;@f8345 ;)              drop
(;@f8346 ;)            end
(;@f8347 ;)            i32.ne
(;@f8348 ;)            br_if 0 (;@4;)
(;@f834a ;)          end
(;@f834b ;)          call 534
(;@f834e ;)          i32.const 1121844
(;@f8353 ;)          i32.load
(;@f8356 ;)          i32.const 26082420
(;@f835b ;)          i32.add
(;@f835c ;)          i32.load
(;@f835f ;)          i32.const 0
(;@f8361 ;)          i32.const 1
(;@f8363 ;)          i32.atomic.rmw.sub offset=1121964
(;@f8369 ;)          i32.const 1073741825
(;@f836f ;)          i32.eq
(;@f8370 ;)          if ;; label = @4
(;@f8372 ;)            i32.const 1121964
(;@f8377 ;)            i32.const 1
(;@f8379 ;)            memory.atomic.notify
(;@f837d ;)            drop
(;@f837e ;)          end
(;@f837f ;)          if ;; label = @4
(;@f8381 ;)            call 188438
(;@f8385 ;)          end
(;@f8386 ;)        end
(;@f8387 ;)        local.get 6
(;@f8389 ;)        call 185170
(;@f838d ;)        global.get 9
(;@f838f ;)        br_if 1 (;@1;)
(;@f8391 ;)        call 534
(;@f8394 ;)        local.get 1
(;@f8396 ;)        i32.const 1121844
(;@f839b ;)        i32.load
(;@f839e ;)        i32.add
(;@f839f ;)        local.get 5
(;@f83a1 ;)        i32.store
(;@f83a4 ;)        i32.const 0
(;@f83a6 ;)        i32.const 1
(;@f83a8 ;)        i32.atomic.rmw.sub offset=1121964
(;@f83ae ;)        i32.const 1073741825
(;@f83b4 ;)        i32.eq
(;@f83b5 ;)        if ;; label = @3
(;@f83b7 ;)          i32.const 1121964
(;@f83bc ;)          i32.const 1
(;@f83be ;)          memory.atomic.notify
(;@f83c2 ;)          drop
(;@f83c3 ;)        end
(;@f83c4 ;)        i32.const 0
(;@f83c6 ;)        call 185084
(;@f83ca ;)        global.get 9
(;@f83cc ;)        br_if 1 (;@1;)
(;@f83ce ;)        i32.const 1
(;@f83d0 ;)        global.set 9
(;@f83d2 ;)        br 1 (;@1;)
(;@f83d4 ;)      end
(;@f83d5 ;)      call 534
(;@f83d8 ;)      i32.const 1121844
(;@f83dd ;)      i32.load
(;@f83e0 ;)      i32.const 26082412
(;@f83e5 ;)      i32.add
(;@f83e6 ;)      i32.const 0
(;@f83e8 ;)      i32.atomic.store
(;@f83ec ;)      i32.const 0
(;@f83ee ;)      i32.const 1
(;@f83f0 ;)      i32.atomic.rmw.sub offset=1121964
(;@f83f6 ;)      i32.const 1073741825
(;@f83fc ;)      i32.eq
(;@f83fd ;)      if ;; label = @2
(;@f83ff ;)        i32.const 1121964
(;@f8404 ;)        i32.const 1
(;@f8406 ;)        memory.atomic.notify
(;@f840a ;)        drop
(;@f840b ;)      end
(;@f840c ;)      i32.const 26082412
(;@f8411 ;)      i32.const 1
(;@f8413 ;)      call 188436
(;@f8417 ;)    end
(;@f8418 ;)  )
(;@fb6b6 ;)  (func (;188432;) (type 26)
(;@fb6b7 ;)    i32.const 1048576
(;@fb6bc ;)    global.set 7
(;@fb6be ;)    i32.const 0
(;@fb6c0 ;)    global.set 8
(;@fb6c2 ;)  )
(;@fb6c4 ;)  (func (;188433;) (type 17) (result i32)
(;@fb6c5 ;)    global.get 9
(;@fb6c7 ;)  )
(;@fb6c9 ;)  (func (;188434;) (type 1) (param i32)
(;@fb6ca ;)    local.get 0
(;@fb6cc ;)    global.set 9
(;@fb6ce ;)  )
