export interface StayPutOptions {
    /** Only block browser gestures inside this element. Default: the whole page, when the page itself does not scroll. */
    surface?: Element | string;
    /** Cancel touchmove so a swipe never turns into a scroll or fling. Default: true. */
    block?: boolean;
    /** Warn in the console when the protection is not in effect. Default: false. */
    debug?: boolean;
}
export interface StayPutGuard {
    /** True when the page is off the top, which is what stops Threads from taking the drag. */
    check(): boolean;
    /** Remove every listener and style. */
    release(): void;
}
export declare function stayPut(options?: StayPutOptions): StayPutGuard;
