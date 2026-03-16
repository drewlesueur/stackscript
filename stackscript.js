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
    if (i >= state.code.length) {
        if (state.codeStack.length) {
            state.code = state.codeStack.pop()
            state.i = state.iStack.pop()
        } else {
            return false
        }
        return true
    }
    var val = state.code[i]
    if (typeof val === "string") {
        if (string.startsWith("/")) {
            state.vals.push(val.slice(1))
        } if (val.trim() == "") {
            return true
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
    }
}

function eval(code) {
    var state = createState()
    state.code = parse(code)
    while (executeNext(state)) { }
    return state
}

var builtins = {
    
}