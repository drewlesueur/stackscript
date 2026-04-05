function createState() {
  return {
    valsStack: [],
    vals: [],
    varsStack: [],
    vars: [],
    codeStack: [],
    code: [],
    iStack: [],
    i: -1
  }
}

function parse(code) {
    var tokens = []
    var tokenStack = []
    var words = code.split(" ")

    for (var i = 0; i < words.length; i++) {
        var word = words[i]
        if (word == "(") {
            tokenStack.push(tokens)
            tokens = []
        } else if (word == ")") {
            var subProgram = tokens
            tokens = tokenStack.pop()
            tokens.push(subProgram)
        } else {
            tokens.push(word)
        }
    }
    return tokens
}

function lookupValue(state, token) {
    if (token in state.vars) {
        return vars[token]
    }
    if (state.varsStack.length) {
        return {type: "undefined", name: token}
    }
    for (let i=0; i < state.varsStack.length; i++) {
        if (token in state.varsStack[i]) {
            return state.varsStack[i][token]
        }
    }
    return {type: "undefined", name: token}
}

function executeNext(state) {
    state.i++
    if (state.i >= state.code.length) {
        if (state.codeStack.length) {
            state.code = state.codeStack.pop()
            state.i = state.iStack.pop()
        } else {
            return false
        }
        return true
    }
    var val = state.code[state.i]
    if (typeof val === "string") {
        if (string.startsWith("/")) {
            state.vals.push(val.slice(1))
        } if (val.trim() == "") {
            return true
        } if (val - 0 == val) {
            state.code[state.i] = val - 0
        } else {
            var shouldCall = false
            if (val.endsWith(".")) {
                shouldCall = true
                val = val.slice(0, -1)
            }
            if (val.length) {
                const value = lookupValue(state, val)
                state.vals.push(value)
            }
        }
        if (shouldCall) {
            var code = state.vals.pop()
            if (Array.isArray(code)) {
                state.iStack.push(state.i)
                state.codeStack.push(state.code)
                state.code = code
                state.i = -1
            } else if (typeof code == "function") {
                code(state)
            }
        }
        return
    }
    state.vals.push(val)
}

function eval(code) {
    var state = createState()
    state.code = parse(code)
    while (executeNext(state)) { }
    return state
}

const builtins = {
  noop() {},
  plus(state) {
    const right = popNumber(state, "plus");
    const left = popNumber(state, "plus");
    state.vals.push(left + right);
  },
  minus(state) {
    const right = popNumber(state, "minus");
    const left = popNumber(state, "minus");
    state.vals.push(left - right);
  },
  times(state) {
    const right = popNumber(state, "times");
    const left = popNumber(state, "times");
    state.vals.push(left * right);
  },
  div(state) {
    const right = popNumber(state, "div");
    const left = popNumber(state, "div");
    state.vals.push(left / right);
  },

  say(state) {
    const val = opStack(state, "say")
    if (typeof val == "object") {
        console.log(JSON.stringify(val, null, "    "))
        return
    }
    console.log(val)
  },

  at(state) {
    const key = popStack(state, "at");
    const target = popStack(state, "at");

    if (Array.isArray(target)) {
      if (!Number.isInteger(key)) {
        throw new Error('The "at" builtin expects an integer index for lists');
      }
      if (key == 0) {
          state.vals.push(null);
      }
      if (key < 0) {
          key = target.length + 1 - key
      }
      const index = key - 1
      if (index >= target.length || index < 0) {
          state.vals.push(null);
          return
      }
      state.vals.push(target[key - 1]);
      return
    }

    if (target !== null && typeof target === "object") {
      if (typeof key !== "string") {
        throw new Error('The "at" builtin expects a string key for objects');
      }

      state.vals.push(target[key]);
      return;
    }

    throw new Error('The "at" builtin expects a list or object');
  },

  slice(state) {
    var resolveSlicePosition = function(index, length) {
      if (index > 0) {
        return index - 1;
      }

      if (index < 0) {
        return length + index;
      }

      return null;
    }

    const end = popStack(state, "slice");
    const start = popStack(state, "slice");
    const list = popStack(state, "slice");

    if (!Array.isArray(list)) {
      throw new Error('The "slice" builtin expects a list');
    }

    if (!Number.isInteger(start) || !Number.isInteger(end)) {
      throw new Error('The "slice" builtin expects integer start and end indexes');
    }

    if (start === 0 || end === 0) {
      state.vals.push([]);
      return;
    }

    const startIndex = resolveSlicePosition(start, list.length);
    const endIndex = resolveSlicePosition(end, list.length);
    const clampedStart = Math.max(0, Math.min(list.length, startIndex));
    const clampedEnd = Math.max(-1, Math.min(list.length - 1, endIndex));

    if (clampedStart > clampedEnd) {
      state.vals.push([]);
      return;
    }

    state.vals.push(list.slice(clampedStart, clampedEnd + 1));
  },

  setAt(state) {
    const value = popStack(state, "setAt");
    const key = popStack(state, "setAt");
    const target = popStack(state, "setAt");

    if (Array.isArray(target)) {
      if (!Number.isInteger(key)) {
        throw new Error('The "setAt" builtin expects an integer index for lists');
      }


      if (key == 0) {
          return
      }
      if (key < 0) {
          key = target.length + 1 - key
      }
      const index = key - 1
      if (index >= target.length || index < 0) {
          return
      }
      target[index] = value;
      return
    }

    if (target !== null && typeof target === "object") {
      if (typeof key !== "string") {
        throw new Error('The "setAt" builtin expects a string key for objects');
      }

      target[key] = value;
      return;
    }

    throw new Error('The "setAt" builtin expects a list or object target');
  },

  store(state) {
    const value = popStack(state, "store");
    const name = popStack(state, "store");
    state.vars[name] = value;
  },

  get(state) {
    const name = popStack(state, "get");
    state.vals.push(lookupValue(state, name));
  },

  "["(state) {
      state.valsStack.push(state.vals)
      state.vals = []
  },

  "]"(state) {
      var oldVals = state.vals
      state.vals = state.valsStack.pop()
      state.vals.push(oldVals)
  },

  "{"(state) {
      state.varsStack.push(state.vars)
      state.vars = {}
  },

  "}"(state) {
      var oldVars = state.vars
      state.vars = state.varsStack.pop()
      state.vars.push(oldVars)
  },
}

function popStack(state, builtinName) {
  const stack = state.vals;

  if (stack.length === 0) {
    throw new Error(`Cannot execute "${builtinName}" on an empty stack`);
  }

  return stack.pop();
}

function popNumber(state, builtinName) {
  const value = popStack(state, builtinName);

  if (typeof value !== "number") {
    throw new Error(`The "${builtinName}" builtin expects numbers`);
  }

  return value;
}