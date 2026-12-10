/** State of data a hook is loading. New hooks use this; older hooks still declare their own copy. */
export type Loadable<T> =
  { status: "loading" } | { status: "error"; error: Error } | { status: "ready"; data: T };
