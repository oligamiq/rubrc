(;@f75e5 ;)  (func (;185082;) (type 26)
(;@f75e6 ;)    (local i32 i32 i32)
(;@f75e8 ;)    i32.const 26079936
(;@f75ed ;)    call 185169
(;@f75f1 ;)    global.get 9
(;@f75f3 ;)    if ;; label = @1
(;@f75f5 ;)      return
(;@f75f6 ;)    end
(;@f75f7 ;)    call 534
(;@f75fa ;)    i32.const 1121844
(;@f75ff ;)    i32.load
(;@f7602 ;)    i32.const 26079940
(;@f7607 ;)    i32.add
(;@f7608 ;)    i32.load
(;@f760b ;)    local.set 0
(;@f760d ;)    i32.const 0
(;@f760f ;)    i32.const 1
(;@f7611 ;)    i32.atomic.rmw.sub offset=1121964
(;@f7617 ;)    i32.const 1073741825
(;@f761d ;)    i32.eq
(;@f761e ;)    if ;; label = @1
(;@f7620 ;)      i32.const 1121964
(;@f7625 ;)      i32.const 1
(;@f7627 ;)      memory.atomic.notify
(;@f762b ;)      drop
(;@f762c ;)    end
(;@f762d ;)    local.get 0
(;@f762f ;)    if ;; label = @1
(;@f7631 ;)      call 534
(;@f7634 ;)      i32.const 1121844
(;@f7639 ;)      i32.load
(;@f763c ;)      i32.const 26079944
(;@f7641 ;)      i32.add
(;@f7642 ;)      i32.load
(;@f7645 ;)      local.set 1
(;@f7647 ;)      i32.const 0
(;@f7649 ;)      i32.const 1
(;@f764b ;)      i32.atomic.rmw.sub offset=1121964
(;@f7651 ;)      i32.const 1073741825
(;@f7657 ;)      i32.eq
(;@f7658 ;)      if ;; label = @2
(;@f765a ;)        i32.const 1121964
(;@f765f ;)        i32.const 1
(;@f7661 ;)        memory.atomic.notify
(;@f7665 ;)        drop
(;@f7666 ;)      end
(;@f7667 ;)      loop ;; label = @2
(;@f7669 ;)        local.get 1
(;@f766b ;)        i32.const 1
(;@f766d ;)        i32.sub
(;@f766e ;)        local.set 2
(;@f7670 ;)        call 534
(;@f7673 ;)        i32.const 1121844
(;@f7678 ;)        i32.load
(;@f767b ;)        i32.const 26079944
(;@f7680 ;)        i32.add
(;@f7681 ;)        local.get 2
(;@f7683 ;)        i32.store
(;@f7686 ;)        i32.const 0
(;@f7688 ;)        i32.const 1
(;@f768a ;)        i32.atomic.rmw.sub offset=1121964
(;@f7690 ;)        i32.const 1073741825
(;@f7696 ;)        i32.eq
(;@f7697 ;)        if ;; label = @3
(;@f7699 ;)          i32.const 1121964
(;@f769e ;)          i32.const 1
(;@f76a0 ;)          memory.atomic.notify
(;@f76a4 ;)          drop
(;@f76a5 ;)        end
(;@f76a6 ;)        local.get 1
(;@f76a8 ;)        i32.const 0
(;@f76aa ;)        i32.gt_s
(;@f76ab ;)        if ;; label = @3
(;@f76ad ;)          loop ;; label = @4
(;@f76af ;)            call 534
(;@f76b2 ;)            i32.const 1121844
(;@f76b7 ;)            i32.load
(;@f76ba ;)            local.tee 0
(;@f76bc ;)            local.get 0
(;@f76be ;)            i32.const 26079940
(;@f76c3 ;)            i32.add
(;@f76c4 ;)            i32.load
(;@f76c7 ;)            local.get 2
(;@f76c9 ;)            i32.const 2
(;@f76cb ;)            i32.shl
(;@f76cc ;)            i32.add
(;@f76cd ;)            local.tee 1
(;@f76cf ;)            i32.const 132
(;@f76d2 ;)            i32.add
(;@f76d3 ;)            i32.add
(;@f76d4 ;)            i32.load
(;@f76d7 ;)            local.get 1
(;@f76d9 ;)            i32.const 4
(;@f76db ;)            i32.add
(;@f76dc ;)            local.get 0
(;@f76de ;)            i32.add
(;@f76df ;)            i32.load
(;@f76e2 ;)            i32.const 0
(;@f76e4 ;)            i32.const 1
(;@f76e6 ;)            i32.atomic.rmw.sub offset=1121964
(;@f76ec ;)            i32.const 1073741825
(;@f76f2 ;)            i32.eq
(;@f76f3 ;)            if ;; label = @5
(;@f76f5 ;)              i32.const 1121964
(;@f76fa ;)              i32.const 1
(;@f76fc ;)              memory.atomic.notify
(;@f7700 ;)              drop
(;@f7701 ;)            end
(;@f7702 ;)            i32.const 26079936
(;@f7707 ;)            call 185170
(;@f770b ;)            global.get 9
(;@f770d ;)            if ;; label = @5
(;@f770f ;)              return
(;@f7710 ;)            end
(;@f7711 ;)            call_indirect 2 (type 1)
(;@f7714 ;)            global.get 9
(;@f7716 ;)            if ;; label = @5
(;@f7718 ;)              return
(;@f7719 ;)            end
(;@f771a ;)            i32.const 26079936
(;@f771f ;)            call 185169
(;@f7723 ;)            global.get 9
(;@f7725 ;)            if ;; label = @5
(;@f7727 ;)              return
(;@f7728 ;)            end
(;@f7729 ;)            call 534
(;@f772c ;)            i32.const 1121844
(;@f7731 ;)            i32.load
(;@f7734 ;)            i32.const 26079944
(;@f7739 ;)            i32.add
(;@f773a ;)            local.tee 0
(;@f773c ;)            local.get 0
(;@f773e ;)            i32.load
(;@f7741 ;)            local.tee 0
(;@f7743 ;)            i32.const 1
(;@f7745 ;)            i32.sub
(;@f7746 ;)            local.tee 2
(;@f7748 ;)            i32.store
(;@f774b ;)            i32.const 0
(;@f774d ;)            i32.const 1
(;@f774f ;)            i32.atomic.rmw.sub offset=1121964
(;@f7755 ;)            i32.const 1073741825
(;@f775b ;)            i32.eq
(;@f775c ;)            if ;; label = @5
(;@f775e ;)              i32.const 1121964
(;@f7763 ;)              i32.const 1
(;@f7765 ;)              memory.atomic.notify
(;@f7769 ;)              drop
(;@f776a ;)            end
(;@f776b ;)            local.get 0
(;@f776d ;)            i32.const 0
(;@f776f ;)            i32.gt_s
(;@f7770 ;)            br_if 0 (;@4;)
(;@f7772 ;)          end
(;@f7773 ;)          call 534
(;@f7776 ;)          i32.const 1121844
(;@f777b ;)          i32.load
(;@f777e ;)          i32.const 26079940
(;@f7783 ;)          i32.add
(;@f7784 ;)          i32.load
(;@f7787 ;)          local.set 0
(;@f7789 ;)          i32.const 0
(;@f778b ;)          i32.const 1
(;@f778d ;)          i32.atomic.rmw.sub offset=1121964
(;@f7793 ;)          i32.const 1073741825
(;@f7799 ;)          i32.eq
(;@f779a ;)          if ;; label = @4
(;@f779c ;)            i32.const 1121964
(;@f77a1 ;)            i32.const 1
(;@f77a3 ;)            memory.atomic.notify
(;@f77a7 ;)            drop
(;@f77a8 ;)          end
(;@f77a9 ;)        end
(;@f77aa ;)        i32.const 32
(;@f77ac ;)        local.set 1
(;@f77ae ;)        call 534
(;@f77b1 ;)        i32.const 1121844
(;@f77b6 ;)        i32.load
(;@f77b9 ;)        i32.const 26079944
(;@f77be ;)        i32.add
(;@f77bf ;)        i32.const 32
(;@f77c1 ;)        i32.store
(;@f77c4 ;)        i32.const 1121844
(;@f77c9 ;)        i32.load
(;@f77cc ;)        i32.const 26079940
(;@f77d1 ;)        i32.add
(;@f77d2 ;)        local.get 0
(;@f77d4 ;)        i32.const 1121844
(;@f77d9 ;)        i32.load
(;@f77dc ;)        i32.add
(;@f77dd ;)        i32.load
(;@f77e0 ;)        local.tee 0
(;@f77e2 ;)        i32.store
(;@f77e5 ;)        i32.const 0
(;@f77e7 ;)        i32.const 1
(;@f77e9 ;)        i32.atomic.rmw.sub offset=1121964
(;@f77ef ;)        i32.const 1073741825
(;@f77f5 ;)        i32.eq
(;@f77f6 ;)        if ;; label = @3
(;@f77f8 ;)          i32.const 1121964
(;@f77fd ;)          i32.const 1
(;@f77ff ;)          memory.atomic.notify
(;@f7803 ;)          drop
(;@f7804 ;)        end
(;@f7805 ;)        local.get 0
(;@f7807 ;)        br_if 0 (;@2;)
(;@f7809 ;)      end
(;@f780a ;)    end
(;@f780b ;)  )
(;@f7886 ;)  (func (;185113;) (type 26)
(;@f7887 ;)    (local i32 i32 i32 i32)
(;@f7889 ;)    call 185125
(;@f788d ;)    global.get 9
(;@f788f ;)    if ;; label = @1
(;@f7891 ;)      return
(;@f7892 ;)    end
(;@f7893 ;)    call 534
(;@f7896 ;)    i32.const 1121844
(;@f789b ;)    i32.load
(;@f789e ;)    i32.add
(;@f789f ;)    i32.load
(;@f78a2 ;)    local.set 1
(;@f78a4 ;)    i32.const 0
(;@f78a6 ;)    i32.const 1
(;@f78a8 ;)    i32.atomic.rmw.sub offset=1121964
(;@f78ae ;)    i32.const 1073741825
(;@f78b4 ;)    i32.eq
(;@f78b5 ;)    if ;; label = @1
(;@f78b7 ;)      i32.const 1121964
(;@f78bc ;)      i32.const 1
(;@f78be ;)      memory.atomic.notify
(;@f78c2 ;)      drop
(;@f78c3 ;)    end
(;@f78c4 ;)    local.get 1
(;@f78c6 ;)    if ;; label = @1
(;@f78c8 ;)      loop ;; label = @2
(;@f78ca ;)        call 534
(;@f78cd ;)        local.get 1
(;@f78cf ;)        i32.const 1121844
(;@f78d4 ;)        i32.load
(;@f78d7 ;)        i32.add
(;@f78d8 ;)        i32.load offset=68
(;@f78db ;)        i32.const 0
(;@f78dd ;)        i32.ge_s
(;@f78de ;)        i32.const 0
(;@f78e0 ;)        i32.const 1
(;@f78e2 ;)        i32.atomic.rmw.sub offset=1121964
(;@f78e8 ;)        i32.const 1073741825
(;@f78ee ;)        i32.eq
(;@f78ef ;)        if ;; label = @3
(;@f78f1 ;)          i32.const 1121964
(;@f78f6 ;)          i32.const 1
(;@f78f8 ;)          memory.atomic.notify
(;@f78fc ;)          drop
(;@f78fd ;)        end
(;@f78fe ;)        if ;; label = @3
(;@f7900 ;)          local.get 1
(;@f7902 ;)          call 185106
(;@f7906 ;)          drop
(;@f7907 ;)          global.get 9
(;@f7909 ;)          if ;; label = @4
(;@f790b ;)            return
(;@f790c ;)          end
(;@f790d ;)        end
(;@f790e ;)        call 534
(;@f7911 ;)        local.get 1
(;@f7913 ;)        i32.const 1121844
(;@f7918 ;)        i32.load
(;@f791b ;)        i32.add
(;@f791c ;)        local.tee 0
(;@f791e ;)        i32.load offset=20
(;@f7921 ;)        local.get 0
(;@f7923 ;)        i32.load offset=24
(;@f7926 ;)        i32.ne
(;@f7927 ;)        i32.const 0
(;@f7929 ;)        i32.const 1
(;@f792b ;)        i32.atomic.rmw.sub offset=1121964
(;@f7931 ;)        i32.const 1073741825
(;@f7937 ;)        i32.eq
(;@f7938 ;)        if ;; label = @3
(;@f793a ;)          i32.const 1121964
(;@f793f ;)          i32.const 1
(;@f7941 ;)          memory.atomic.notify
(;@f7945 ;)          drop
(;@f7946 ;)        end
(;@f7947 ;)        if ;; label = @3
(;@f7949 ;)          call 534
(;@f794c ;)          local.get 1
(;@f794e ;)          i32.const 1121844
(;@f7953 ;)          i32.load
(;@f7956 ;)          i32.add
(;@f7957 ;)          i32.load offset=32
(;@f795a ;)          local.set 0
(;@f795c ;)          i32.const 0
(;@f795e ;)          i32.const 1
(;@f7960 ;)          i32.atomic.rmw.sub offset=1121964
(;@f7966 ;)          i32.const 1073741825
(;@f796c ;)          i32.eq
(;@f796d ;)          if ;; label = @4
(;@f796f ;)            i32.const 1121964
(;@f7974 ;)            i32.const 1
(;@f7976 ;)            memory.atomic.notify
(;@f797a ;)            drop
(;@f797b ;)          end
(;@f797c ;)          local.get 1
(;@f797e ;)          i32.const 0
(;@f7980 ;)          i32.const 0
(;@f7982 ;)          local.get 0
(;@f7984 ;)          call_indirect 2 (type 3)
(;@f7987 ;)          drop
(;@f7988 ;)          global.get 9
(;@f798a ;)          if ;; label = @4
(;@f798c ;)            return
(;@f798d ;)          end
(;@f798e ;)        end
(;@f798f ;)        call 534
(;@f7992 ;)        local.get 1
(;@f7994 ;)        i32.const 1121844
(;@f7999 ;)        i32.load
(;@f799c ;)        i32.add
(;@f799d ;)        local.tee 0
(;@f799f ;)        i32.load offset=4
(;@f79a2 ;)        local.tee 2
(;@f79a4 ;)        local.get 0
(;@f79a6 ;)        i32.load offset=8
(;@f79a9 ;)        local.tee 0
(;@f79ab ;)        i32.ne
(;@f79ac ;)        i32.const 0
(;@f79ae ;)        i32.const 1
(;@f79b0 ;)        i32.atomic.rmw.sub offset=1121964
(;@f79b6 ;)        i32.const 1073741825
(;@f79bc ;)        i32.eq
(;@f79bd ;)        if ;; label = @3
(;@f79bf ;)          i32.const 1121964
(;@f79c4 ;)          i32.const 1
(;@f79c6 ;)          memory.atomic.notify
(;@f79ca ;)          drop
(;@f79cb ;)        end
(;@f79cc ;)        if ;; label = @3
(;@f79ce ;)          local.get 1
(;@f79d0 ;)          local.get 2
(;@f79d2 ;)          local.get 0
(;@f79d4 ;)          i32.sub
(;@f79d5 ;)          i64.extend_i32_s
(;@f79d6 ;)          i32.const 1
(;@f79d8 ;)          call 534
(;@f79db ;)          local.get 1
(;@f79dd ;)          i32.const 1121844
(;@f79e2 ;)          i32.load
(;@f79e5 ;)          i32.add
(;@f79e6 ;)          i32.load offset=36
(;@f79e9 ;)          i32.const 0
(;@f79eb ;)          i32.const 1
(;@f79ed ;)          i32.atomic.rmw.sub offset=1121964
(;@f79f3 ;)          i32.const 1073741825
(;@f79f9 ;)          i32.eq
(;@f79fa ;)          if ;; label = @4
(;@f79fc ;)            i32.const 1121964
(;@f7a01 ;)            i32.const 1
(;@f7a03 ;)            memory.atomic.notify
(;@f7a07 ;)            drop
(;@f7a08 ;)          end
(;@f7a09 ;)          call_indirect 2 (type 87)
(;@f7a0c ;)          drop
(;@f7a0d ;)          global.get 9
(;@f7a0f ;)          if ;; label = @4
(;@f7a11 ;)            return
(;@f7a12 ;)          end
(;@f7a13 ;)        end
(;@f7a14 ;)        call 534
(;@f7a17 ;)        local.get 1
(;@f7a19 ;)        i32.const 1121844
(;@f7a1e ;)        i32.load
(;@f7a21 ;)        i32.add
(;@f7a22 ;)        i32.load offset=52
(;@f7a25 ;)        local.set 1
(;@f7a27 ;)        i32.const 0
(;@f7a29 ;)        i32.const 1
(;@f7a2b ;)        i32.atomic.rmw.sub offset=1121964
(;@f7a31 ;)        i32.const 1073741825
(;@f7a37 ;)        i32.eq
(;@f7a38 ;)        if ;; label = @3
(;@f7a3a ;)          i32.const 1121964
(;@f7a3f ;)          i32.const 1
(;@f7a41 ;)          memory.atomic.notify
(;@f7a45 ;)          drop
(;@f7a46 ;)        end
(;@f7a47 ;)        local.get 1
(;@f7a49 ;)        br_if 0 (;@2;)
(;@f7a4b ;)      end
(;@f7a4c ;)    end
(;@f7a4d ;)    call 534
(;@f7a50 ;)    i32.const 1121844
(;@f7a55 ;)    i32.load
(;@f7a58 ;)    i32.const 25778480
(;@f7a5d ;)    i32.add
(;@f7a5e ;)    i32.load
(;@f7a61 ;)    local.tee 1
(;@f7a63 ;)    i32.eqz
(;@f7a64 ;)    local.set 0
(;@f7a66 ;)    i32.const 0
(;@f7a68 ;)    i32.const 1
(;@f7a6a ;)    i32.atomic.rmw.sub offset=1121964
(;@f7a70 ;)    i32.const 1073741825
(;@f7a76 ;)    i32.eq
(;@f7a77 ;)    if ;; label = @1
(;@f7a79 ;)      i32.const 1121964
(;@f7a7e ;)      i32.const 1
(;@f7a80 ;)      memory.atomic.notify
(;@f7a84 ;)      drop
(;@f7a85 ;)    end
(;@f7a86 ;)    block ;; label = @1
(;@f7a88 ;)      local.get 0
(;@f7a8a ;)      br_if 0 (;@1;)
(;@f7a8c ;)      call 534
(;@f7a8f ;)      local.get 1
(;@f7a91 ;)      i32.const 1121844
(;@f7a96 ;)      i32.load
(;@f7a99 ;)      i32.add
(;@f7a9a ;)      i32.load offset=68
(;@f7a9d ;)      i32.const 0
(;@f7a9f ;)      i32.ge_s
(;@f7aa0 ;)      i32.const 0
(;@f7aa2 ;)      i32.const 1
(;@f7aa4 ;)      i32.atomic.rmw.sub offset=1121964
(;@f7aaa ;)      i32.const 1073741825
(;@f7ab0 ;)      i32.eq
(;@f7ab1 ;)      if ;; label = @2
(;@f7ab3 ;)        i32.const 1121964
(;@f7ab8 ;)        i32.const 1
(;@f7aba ;)        memory.atomic.notify
(;@f7abe ;)        drop
(;@f7abf ;)      end
(;@f7ac0 ;)      if ;; label = @2
(;@f7ac2 ;)        local.get 1
(;@f7ac4 ;)        call 185106
(;@f7ac8 ;)        drop
(;@f7ac9 ;)        global.get 9
(;@f7acb ;)        if ;; label = @3
(;@f7acd ;)          return
(;@f7ace ;)        end
(;@f7acf ;)      end
(;@f7ad0 ;)      call 534
(;@f7ad3 ;)      local.get 1
(;@f7ad5 ;)      i32.const 1121844
(;@f7ada ;)      i32.load
(;@f7add ;)      i32.add
(;@f7ade ;)      local.tee 0
(;@f7ae0 ;)      i32.load offset=20
(;@f7ae3 ;)      local.get 0
(;@f7ae5 ;)      i32.load offset=24
(;@f7ae8 ;)      i32.ne
(;@f7ae9 ;)      i32.const 0
(;@f7aeb ;)      i32.const 1
(;@f7aed ;)      i32.atomic.rmw.sub offset=1121964
(;@f7af3 ;)      i32.const 1073741825
(;@f7af9 ;)      i32.eq
(;@f7afa ;)      if ;; label = @2
(;@f7afc ;)        i32.const 1121964
(;@f7b01 ;)        i32.const 1
(;@f7b03 ;)        memory.atomic.notify
(;@f7b07 ;)        drop
(;@f7b08 ;)      end
(;@f7b09 ;)      if ;; label = @2
(;@f7b0b ;)        call 534
(;@f7b0e ;)        local.get 1
(;@f7b10 ;)        i32.const 1121844
(;@f7b15 ;)        i32.load
(;@f7b18 ;)        i32.add
(;@f7b19 ;)        i32.load offset=32
(;@f7b1c ;)        local.set 0
(;@f7b1e ;)        i32.const 0
(;@f7b20 ;)        i32.const 1
(;@f7b22 ;)        i32.atomic.rmw.sub offset=1121964
(;@f7b28 ;)        i32.const 1073741825
(;@f7b2e ;)        i32.eq
(;@f7b2f ;)        if ;; label = @3
(;@f7b31 ;)          i32.const 1121964
(;@f7b36 ;)          i32.const 1
(;@f7b38 ;)          memory.atomic.notify
(;@f7b3c ;)          drop
(;@f7b3d ;)        end
(;@f7b3e ;)        local.get 1
(;@f7b40 ;)        i32.const 0
(;@f7b42 ;)        i32.const 0
(;@f7b44 ;)        local.get 0
(;@f7b46 ;)        call_indirect 2 (type 3)
(;@f7b49 ;)        drop
(;@f7b4a ;)        global.get 9
(;@f7b4c ;)        if ;; label = @3
(;@f7b4e ;)          return
(;@f7b4f ;)        end
(;@f7b50 ;)      end
(;@f7b51 ;)      call 534
(;@f7b54 ;)      local.get 1
(;@f7b56 ;)      i32.const 1121844
(;@f7b5b ;)      i32.load
(;@f7b5e ;)      i32.add
(;@f7b5f ;)      local.tee 0
(;@f7b61 ;)      i32.load offset=4
(;@f7b64 ;)      local.tee 2
(;@f7b66 ;)      local.get 0
(;@f7b68 ;)      i32.load offset=8
(;@f7b6b ;)      local.tee 0
(;@f7b6d ;)      i32.eq
(;@f7b6e ;)      i32.const 0
(;@f7b70 ;)      i32.const 1
(;@f7b72 ;)      i32.atomic.rmw.sub offset=1121964
(;@f7b78 ;)      i32.const 1073741825
(;@f7b7e ;)      i32.eq
(;@f7b7f ;)      if ;; label = @2
(;@f7b81 ;)        i32.const 1121964
(;@f7b86 ;)        i32.const 1
(;@f7b88 ;)        memory.atomic.notify
(;@f7b8c ;)        drop
(;@f7b8d ;)      end
(;@f7b8e ;)      br_if 0 (;@1;)
(;@f7b90 ;)      local.get 1
(;@f7b92 ;)      local.get 2
(;@f7b94 ;)      local.get 0
(;@f7b96 ;)      i32.sub
(;@f7b97 ;)      i64.extend_i32_s
(;@f7b98 ;)      i32.const 1
(;@f7b9a ;)      call 534
(;@f7b9d ;)      local.get 1
(;@f7b9f ;)      i32.const 1121844
(;@f7ba4 ;)      i32.load
(;@f7ba7 ;)      i32.add
(;@f7ba8 ;)      i32.load offset=36
(;@f7bab ;)      i32.const 0
(;@f7bad ;)      i32.const 1
(;@f7baf ;)      i32.atomic.rmw.sub offset=1121964
(;@f7bb5 ;)      i32.const 1073741825
(;@f7bbb ;)      i32.eq
(;@f7bbc ;)      if ;; label = @2
(;@f7bbe ;)        i32.const 1121964
(;@f7bc3 ;)        i32.const 1
(;@f7bc5 ;)        memory.atomic.notify
(;@f7bc9 ;)        drop
(;@f7bca ;)      end
(;@f7bcb ;)      call_indirect 2 (type 87)
(;@f7bce ;)      drop
(;@f7bcf ;)      global.get 9
(;@f7bd1 ;)      if ;; label = @2
(;@f7bd3 ;)        return
(;@f7bd4 ;)      end
(;@f7bd5 ;)    end
(;@f7bd6 ;)    call 534
(;@f7bd9 ;)    i32.const 1121844
(;@f7bde ;)    i32.load
(;@f7be1 ;)    i32.const 25778616
(;@f7be6 ;)    i32.add
(;@f7be7 ;)    i32.load
(;@f7bea ;)    local.tee 1
(;@f7bec ;)    i32.eqz
(;@f7bed ;)    local.set 0
(;@f7bef ;)    i32.const 0
(;@f7bf1 ;)    i32.const 1
(;@f7bf3 ;)    i32.atomic.rmw.sub offset=1121964
(;@f7bf9 ;)    i32.const 1073741825
(;@f7bff ;)    i32.eq
(;@f7c00 ;)    if ;; label = @1
(;@f7c02 ;)      i32.const 1121964
(;@f7c07 ;)      i32.const 1
(;@f7c09 ;)      memory.atomic.notify
(;@f7c0d ;)      drop
(;@f7c0e ;)    end
(;@f7c0f ;)    block ;; label = @1
(;@f7c11 ;)      local.get 0
(;@f7c13 ;)      br_if 0 (;@1;)
(;@f7c15 ;)      call 534
(;@f7c18 ;)      local.get 1
(;@f7c1a ;)      i32.const 1121844
(;@f7c1f ;)      i32.load
(;@f7c22 ;)      i32.add
(;@f7c23 ;)      i32.load offset=68
(;@f7c26 ;)      i32.const 0
(;@f7c28 ;)      i32.ge_s
(;@f7c29 ;)      i32.const 0
(;@f7c2b ;)      i32.const 1
(;@f7c2d ;)      i32.atomic.rmw.sub offset=1121964
(;@f7c33 ;)      i32.const 1073741825
(;@f7c39 ;)      i32.eq
(;@f7c3a ;)      if ;; label = @2
(;@f7c3c ;)        i32.const 1121964
(;@f7c41 ;)        i32.const 1
(;@f7c43 ;)        memory.atomic.notify
(;@f7c47 ;)        drop
(;@f7c48 ;)      end
(;@f7c49 ;)      if ;; label = @2
(;@f7c4b ;)        local.get 1
(;@f7c4d ;)        call 185106
(;@f7c51 ;)        drop
(;@f7c52 ;)        global.get 9
(;@f7c54 ;)        if ;; label = @3
(;@f7c56 ;)          return
(;@f7c57 ;)        end
(;@f7c58 ;)      end
(;@f7c59 ;)      call 534
(;@f7c5c ;)      local.get 1
(;@f7c5e ;)      i32.const 1121844
(;@f7c63 ;)      i32.load
(;@f7c66 ;)      i32.add
(;@f7c67 ;)      local.tee 0
(;@f7c69 ;)      i32.load offset=20
(;@f7c6c ;)      local.get 0
(;@f7c6e ;)      i32.load offset=24
(;@f7c71 ;)      i32.ne
(;@f7c72 ;)      i32.const 0
(;@f7c74 ;)      i32.const 1
(;@f7c76 ;)      i32.atomic.rmw.sub offset=1121964
(;@f7c7c ;)      i32.const 1073741825
(;@f7c82 ;)      i32.eq
(;@f7c83 ;)      if ;; label = @2
(;@f7c85 ;)        i32.const 1121964
(;@f7c8a ;)        i32.const 1
(;@f7c8c ;)        memory.atomic.notify
(;@f7c90 ;)        drop
(;@f7c91 ;)      end
(;@f7c92 ;)      if ;; label = @2
(;@f7c94 ;)        call 534
(;@f7c97 ;)        local.get 1
(;@f7c99 ;)        i32.const 1121844
(;@f7c9e ;)        i32.load
(;@f7ca1 ;)        i32.add
(;@f7ca2 ;)        i32.load offset=32
(;@f7ca5 ;)        local.set 0
(;@f7ca7 ;)        i32.const 0
(;@f7ca9 ;)        i32.const 1
(;@f7cab ;)        i32.atomic.rmw.sub offset=1121964
(;@f7cb1 ;)        i32.const 1073741825
(;@f7cb7 ;)        i32.eq
(;@f7cb8 ;)        if ;; label = @3
(;@f7cba ;)          i32.const 1121964
(;@f7cbf ;)          i32.const 1
(;@f7cc1 ;)          memory.atomic.notify
(;@f7cc5 ;)          drop
(;@f7cc6 ;)        end
(;@f7cc7 ;)        local.get 1
(;@f7cc9 ;)        i32.const 0
(;@f7ccb ;)        i32.const 0
(;@f7ccd ;)        local.get 0
(;@f7ccf ;)        call_indirect 2 (type 3)
(;@f7cd2 ;)        drop
(;@f7cd3 ;)        global.get 9
(;@f7cd5 ;)        if ;; label = @3
(;@f7cd7 ;)          return
(;@f7cd8 ;)        end
(;@f7cd9 ;)      end
(;@f7cda ;)      call 534
(;@f7cdd ;)      local.get 1
(;@f7cdf ;)      i32.const 1121844
(;@f7ce4 ;)      i32.load
(;@f7ce7 ;)      i32.add
(;@f7ce8 ;)      local.tee 0
(;@f7cea ;)      i32.load offset=4
(;@f7ced ;)      local.tee 2
(;@f7cef ;)      local.get 0
(;@f7cf1 ;)      i32.load offset=8
(;@f7cf4 ;)      local.tee 0
(;@f7cf6 ;)      i32.eq
(;@f7cf7 ;)      i32.const 0
(;@f7cf9 ;)      i32.const 1
(;@f7cfb ;)      i32.atomic.rmw.sub offset=1121964
(;@f7d01 ;)      i32.const 1073741825
(;@f7d07 ;)      i32.eq
(;@f7d08 ;)      if ;; label = @2
(;@f7d0a ;)        i32.const 1121964
(;@f7d0f ;)        i32.const 1
(;@f7d11 ;)        memory.atomic.notify
(;@f7d15 ;)        drop
(;@f7d16 ;)      end
(;@f7d17 ;)      br_if 0 (;@1;)
(;@f7d19 ;)      local.get 1
(;@f7d1b ;)      local.get 2
(;@f7d1d ;)      local.get 0
(;@f7d1f ;)      i32.sub
(;@f7d20 ;)      i64.extend_i32_s
(;@f7d21 ;)      i32.const 1
(;@f7d23 ;)      call 534
(;@f7d26 ;)      local.get 1
(;@f7d28 ;)      i32.const 1121844
(;@f7d2d ;)      i32.load
(;@f7d30 ;)      i32.add
(;@f7d31 ;)      i32.load offset=36
(;@f7d34 ;)      i32.const 0
(;@f7d36 ;)      i32.const 1
(;@f7d38 ;)      i32.atomic.rmw.sub offset=1121964
(;@f7d3e ;)      i32.const 1073741825
(;@f7d44 ;)      i32.eq
(;@f7d45 ;)      if ;; label = @2
(;@f7d47 ;)        i32.const 1121964
(;@f7d4c ;)        i32.const 1
(;@f7d4e ;)        memory.atomic.notify
(;@f7d52 ;)        drop
(;@f7d53 ;)      end
(;@f7d54 ;)      call_indirect 2 (type 87)
(;@f7d57 ;)      drop
(;@f7d58 ;)      global.get 9
(;@f7d5a ;)      if ;; label = @2
(;@f7d5c ;)        return
(;@f7d5d ;)      end
(;@f7d5e ;)    end
(;@f7d5f ;)    call 534
(;@f7d62 ;)    i32.const 1121844
(;@f7d67 ;)    i32.load
(;@f7d6a ;)    i32.const 25778344
(;@f7d6f ;)    i32.add
(;@f7d70 ;)    i32.load
(;@f7d73 ;)    local.tee 1
(;@f7d75 ;)    i32.eqz
(;@f7d76 ;)    local.set 0
(;@f7d78 ;)    i32.const 0
(;@f7d7a ;)    i32.const 1
(;@f7d7c ;)    i32.atomic.rmw.sub offset=1121964
(;@f7d82 ;)    i32.const 1073741825
(;@f7d88 ;)    i32.eq
(;@f7d89 ;)    if ;; label = @1
(;@f7d8b ;)      i32.const 1121964
(;@f7d90 ;)      i32.const 1
(;@f7d92 ;)      memory.atomic.notify
(;@f7d96 ;)      drop
(;@f7d97 ;)    end
(;@f7d98 ;)    block ;; label = @1
(;@f7d9a ;)      local.get 0
(;@f7d9c ;)      br_if 0 (;@1;)
(;@f7d9e ;)      call 534
(;@f7da1 ;)      local.get 1
(;@f7da3 ;)      i32.const 1121844
(;@f7da8 ;)      i32.load
(;@f7dab ;)      i32.add
(;@f7dac ;)      i32.load offset=68
(;@f7daf ;)      i32.const 0
(;@f7db1 ;)      i32.ge_s
(;@f7db2 ;)      i32.const 0
(;@f7db4 ;)      i32.const 1
(;@f7db6 ;)      i32.atomic.rmw.sub offset=1121964
(;@f7dbc ;)      i32.const 1073741825
(;@f7dc2 ;)      i32.eq
(;@f7dc3 ;)      if ;; label = @2
(;@f7dc5 ;)        i32.const 1121964
(;@f7dca ;)        i32.const 1
(;@f7dcc ;)        memory.atomic.notify
(;@f7dd0 ;)        drop
(;@f7dd1 ;)      end
(;@f7dd2 ;)      if ;; label = @2
(;@f7dd4 ;)        local.get 1
(;@f7dd6 ;)        call 185106
(;@f7dda ;)        drop
(;@f7ddb ;)        global.get 9
(;@f7ddd ;)        if ;; label = @3
(;@f7ddf ;)          return
(;@f7de0 ;)        end
(;@f7de1 ;)      end
(;@f7de2 ;)      call 534
(;@f7de5 ;)      local.get 1
(;@f7de7 ;)      i32.const 1121844
(;@f7dec ;)      i32.load
(;@f7def ;)      i32.add
(;@f7df0 ;)      local.tee 0
(;@f7df2 ;)      i32.load offset=20
(;@f7df5 ;)      local.get 0
(;@f7df7 ;)      i32.load offset=24
(;@f7dfa ;)      i32.ne
(;@f7dfb ;)      i32.const 0
(;@f7dfd ;)      i32.const 1
(;@f7dff ;)      i32.atomic.rmw.sub offset=1121964
(;@f7e05 ;)      i32.const 1073741825
(;@f7e0b ;)      i32.eq
(;@f7e0c ;)      if ;; label = @2
(;@f7e0e ;)        i32.const 1121964
(;@f7e13 ;)        i32.const 1
(;@f7e15 ;)        memory.atomic.notify
(;@f7e19 ;)        drop
(;@f7e1a ;)      end
(;@f7e1b ;)      if ;; label = @2
(;@f7e1d ;)        call 534
(;@f7e20 ;)        local.get 1
(;@f7e22 ;)        i32.const 1121844
(;@f7e27 ;)        i32.load
(;@f7e2a ;)        i32.add
(;@f7e2b ;)        i32.load offset=32
(;@f7e2e ;)        local.set 0
(;@f7e30 ;)        i32.const 0
(;@f7e32 ;)        i32.const 1
(;@f7e34 ;)        i32.atomic.rmw.sub offset=1121964
(;@f7e3a ;)        i32.const 1073741825
(;@f7e40 ;)        i32.eq
(;@f7e41 ;)        if ;; label = @3
(;@f7e43 ;)          i32.const 1121964
(;@f7e48 ;)          i32.const 1
(;@f7e4a ;)          memory.atomic.notify
(;@f7e4e ;)          drop
(;@f7e4f ;)        end
(;@f7e50 ;)        local.get 1
(;@f7e52 ;)        i32.const 0
(;@f7e54 ;)        i32.const 0
(;@f7e56 ;)        local.get 0
(;@f7e58 ;)        call_indirect 2 (type 3)
(;@f7e5b ;)        drop
(;@f7e5c ;)        global.get 9
(;@f7e5e ;)        if ;; label = @3
(;@f7e60 ;)          return
(;@f7e61 ;)        end
(;@f7e62 ;)      end
(;@f7e63 ;)      call 534
(;@f7e66 ;)      local.get 1
(;@f7e68 ;)      i32.const 1121844
(;@f7e6d ;)      i32.load
(;@f7e70 ;)      i32.add
(;@f7e71 ;)      local.tee 0
(;@f7e73 ;)      i32.load offset=4
(;@f7e76 ;)      local.tee 2
(;@f7e78 ;)      local.get 0
(;@f7e7a ;)      i32.load offset=8
(;@f7e7d ;)      local.tee 0
(;@f7e7f ;)      i32.eq
(;@f7e80 ;)      i32.const 0
(;@f7e82 ;)      i32.const 1
(;@f7e84 ;)      i32.atomic.rmw.sub offset=1121964
(;@f7e8a ;)      i32.const 1073741825
(;@f7e90 ;)      i32.eq
(;@f7e91 ;)      if ;; label = @2
(;@f7e93 ;)        i32.const 1121964
(;@f7e98 ;)        i32.const 1
(;@f7e9a ;)        memory.atomic.notify
(;@f7e9e ;)        drop
(;@f7e9f ;)      end
(;@f7ea0 ;)      br_if 0 (;@1;)
(;@f7ea2 ;)      local.get 1
(;@f7ea4 ;)      local.get 2
(;@f7ea6 ;)      local.get 0
(;@f7ea8 ;)      i32.sub
(;@f7ea9 ;)      i64.extend_i32_s
(;@f7eaa ;)      i32.const 1
(;@f7eac ;)      call 534
(;@f7eaf ;)      local.get 1
(;@f7eb1 ;)      i32.const 1121844
(;@f7eb6 ;)      i32.load
(;@f7eb9 ;)      i32.add
(;@f7eba ;)      i32.load offset=36
(;@f7ebd ;)      i32.const 0
(;@f7ebf ;)      i32.const 1
(;@f7ec1 ;)      i32.atomic.rmw.sub offset=1121964
(;@f7ec7 ;)      i32.const 1073741825
(;@f7ecd ;)      i32.eq
(;@f7ece ;)      if ;; label = @2
(;@f7ed0 ;)        i32.const 1121964
(;@f7ed5 ;)        i32.const 1
(;@f7ed7 ;)        memory.atomic.notify
(;@f7edb ;)        drop
(;@f7edc ;)      end
(;@f7edd ;)      call_indirect 2 (type 87)
(;@f7ee0 ;)      drop
(;@f7ee1 ;)    end
(;@f7ee2 ;)  )
