window.PPLPresets = {
    DEFAULT_ABOUT_TEXT:
        "PPL: Please Patch Legacy was built to rescue developers from unc-ish (brittle) legacy codebases and outdated dependencies. " +
        "Paste legacy snippets, upload manifests like requirements.txt or package.json, or import straight from a public GitHub repository, " +
        "then inspect a side-by-side Before vs. After breakdown with optional Second-Agent security auditing. " +
        "TBH this was made to rescue myself from the pain of manually researching topics and cleaning messy datasets—this took me idk how many days and constant questioning of my life choices. " +
        "I originally had to use one AI model that is free CUZ NONE IS FREE THESE DAYS, but after larping a few days on Insta I found out the AI chip company had free AI models too, so like a hungry dawg I lunged on that and hooked it in here. " +
        "The theme was inspired by Rosaria—specifically her Indenture namecard (from Genshin Impact)—and the name PPL was inspired by my tears and backpain.",

    GOAL_PRESETS: {
        full_autonomous: {
            mode: "full_autonomous",
            targetStack: "Latest stable LTS & modern best practices",
        },
        py2to3: {
            mode: "full_autonomous",
            targetStack: "Python 3.12+ (f-strings, pathlib, typing, modern standard library)",
        },
        flask_to_fastapi: {
            mode: "full_autonomous",
            targetStack: "FastAPI + Pydantic v2 + Async endpoints + type annotations",
        },
        django_modern: {
            mode: "full_autonomous",
            targetStack: "Modern Django 5.x with async views, path() routing, and clean ORM queries",
        },
        requests_to_httpx: {
            mode: "full_autonomous",
            targetStack: "Async httpx.AsyncClient with timeouts, retries, and structured error handling",
        },
        pydantic_v1_to_v2: {
            mode: "migrate_dependencies",
            targetStack: "Pydantic v2 (model_validate, model_dump, ConfigDict, field_validator)",
        },
        sqlalchemy_1_to_2: {
            mode: "full_autonomous",
            targetStack: "SQLAlchemy 2.0 (Mapped, mapped_column, select() statements, async-ready)",
        },
        clean_code: {
            mode: "refactor",
            targetStack: "Clean Code, SOLID architecture, strict typing, and defensive error handling",
        },
        security_hardening: {
            mode: "refactor",
            targetStack: "OWASP-hardened code (parameterized SQL, no hardcoded secrets, safe input validation)",
        },
        perf_async: {
            mode: "refactor",
            targetStack: "High-performance async concurrency, O(n) algorithms, and minimal allocations",
        },
        upgrade_deps: {
            mode: "migrate_dependencies",
            targetStack: "Latest stable LTS packages and modern non-deprecated library equivalents",
        },
        js_to_ts: {
            mode: "full_autonomous",
            targetStack: "Modern ES2024+ / TypeScript with async-await and strict interfaces",
        },
        react_class_to_hooks: {
            mode: "full_autonomous",
            targetStack: "Modern React Functional Components with Hooks (useState, useEffect, useCallback)",
        },
        cjs_to_esm: {
            mode: "migrate_dependencies",
            targetStack: "Modern ES Modules (import/export) replacing CommonJS require/module.exports",
        },
        unit_tests: {
            mode: "refactor",
            targetStack: "Comprehensive unit test suite (Pytest / Vitest) covering edge cases and mocks",
        },
    },

    SAMPLE_SNIPPETS: {
        py2: {
            filename: "legacy_fetcher.py",
            goal: "py2to3",
            code: [
                "import urllib2",
                "import ConfigParser",
                "",
                "def fetch_users(urls, headers):",
                "    results = {}",
                "    for i in xrange(len(urls)):",
                "        url = urls[i]",
                "        try:",
                "            req = urllib2.Request(url, headers=headers)",
                "            resp = urllib2.urlopen(req)",
                "            results[url] = resp.read()",
                "        except urllib2.URLError, e:",
                "            print 'Failed to fetch %s: %s' % (url, e)",
                "    for k, v in results.iteritems():",
                "        print k, len(v)",
                "    return results",
            ].join("\n"),
        },
        flask: {
            filename: "flask_users_api.py",
            goal: "flask_to_fastapi",
            code: [
                "from flask import Flask, request, jsonify",
                "import sqlite3",
                "",
                "app = Flask(__name__)",
                "",
                "@app.route('/users/<int:user_id>', methods=['GET'])",
                "def get_user(user_id):",
                "    conn = sqlite3.connect('users.db')",
                "    cur = conn.cursor()",
                "    cur.execute('SELECT id, name, email FROM users WHERE id = %s' % user_id)",
                "    row = cur.fetchone()",
                "    conn.close()",
                "    if not row:",
                "        return jsonify({'error': 'Not found'}), 404",
                "    return jsonify({'id': row[0], 'name': row[1], 'email': row[2]}), 200",
                "",
                "@app.route('/users', methods=['POST'])",
                "def create_user():",
                "    data = request.get_json()",
                "    if not data or 'name' not in data or 'email' not in data:",
                "        return jsonify({'error': 'Missing fields'}), 400",
                "    return jsonify({'status': 'created', 'user': data}), 201",
                "",
                "if __name__ == '__main__':",
                "    app.run(debug=True, port=5000)",
            ].join("\n"),
        },
        deps: {
            filename: "requirements.txt",
            goal: "upgrade_deps",
            code: [
                "Flask==0.12.2",
                "Werkzeug==0.14.1",
                "requests==2.18.4",
                "pycrypto==2.6.1",
                "pydantic==1.10.2",
                "nose==1.3.7",
                "python-jose==3.1.0",
                "SQLAlchemy==1.3.24",
            ].join("\n"),
        },
        js: {
            filename: "legacy_orders.js",
            goal: "js_to_ts",
            code: [
                "var request = require('request');",
                "",
                "function getOrderDetails(orderId, callback) {",
                "    var url = 'https://api.example.com/orders/' + orderId;",
                "    request(url, function (err, response, body) {",
                "        if (err) {",
                "            return callback(err, null);",
                "        }",
                "        var parsed = JSON.parse(body);",
                "        callback(null, parsed);",
                "    });",
                "}",
                "",
                "module.exports = { getOrderDetails: getOrderDetails };",
            ].join("\n"),
        },
    },
};