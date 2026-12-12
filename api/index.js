// server/app.ts
import cors from "cors";
import express from "express";

// server/routes/index.ts
import { Router } from "express";

// server/config.ts
var ACCESS_CODE = (process.env.ACCESS_CODE ?? "").trim();
var RATE_LIMIT_PER_MIN = Number(process.env.RATE_LIMIT_PER_MIN ?? 20);
function resolveProvider(override) {
  const envBase = (process.env.LLM_BASE_URL ?? "").trim();
  const envKey = (process.env.LLM_API_KEY ?? "").trim();
  const envModel = (process.env.LLM_MODEL ?? "").trim();
  const baseUrl = (override?.baseUrl ?? envBase).trim();
  const apiKey = (override?.apiKey ?? envKey).trim();
  const model = (override?.model ?? envModel).trim();
  const overridden = Boolean(
    override?.baseUrl && override.baseUrl.trim() !== envBase || override?.model && override.model.trim() !== envModel || override?.apiKey && override.apiKey.trim() !== envKey
  );
  return { baseUrl, apiKey, model, overridden };
}
function providerConfigured(p) {
  return Boolean(p.baseUrl && p.apiKey && p.model);
}

// server/middleware/guard.ts
function accessGuard(req, res, next) {
  if (!ACCESS_CODE) {
    next();
    return;
  }
  const provided = String(req.header("x-access-code") ?? req.query.accessCode ?? "");
  if (provided === ACCESS_CODE) {
    next();
    return;
  }
  res.status(401).json({ error: "\u9700\u8981\u8BBF\u95EE\u7801", hint: "\u5728\u8BBE\u7F6E\u91CC\u586B\u5199\u8BBF\u95EE\u7801\u540E\u91CD\u8BD5" });
}

// server/services/rate-limit.ts
var hits = /* @__PURE__ */ new Map();
function allow(ip, limit) {
  if (!limit || limit <= 0) return true;
  const now = Date.now();
  const windowStart = now - 6e4;
  const list = (hits.get(ip) ?? []).filter((t) => t > windowStart);
  if (list.length >= limit) {
    hits.set(ip, list);
    return false;
  }
  list.push(now);
  hits.set(ip, list);
  return true;
}

// server/services/ai.ts
import { randomUUID } from "node:crypto";

// shared/topic-anchors.json
var topic_anchors_default = {
  generatedAt: "2026-12-12",
  topics: [
    {
      id: "t1",
      title: "\u8BBE\u8BA1\u9898\u4E13\u9879",
      groups: [
        {
          id: "t1-g1",
          title: "E-R \u56FE\u7684\u6784\u6210",
          method: [
            "E-R \u56FE\u53C8\u79F0\u5B9E\u4F53\u5173\u7CFB\u56FE\uFF0C\u662F\u4E00\u79CD\u63D0\u4F9B\u4E86\u5B9E\u4F53\u3001\u5C5E\u6027\u548C\u8054\u7CFB\u7684\u65B9\u6CD5\uFF0C\u7528\u6765\u63CF\u8FF0\u73B0\u5B9E\u4E16\u754C\u7684\u6982\u5FF5\u6A21\u578B\u3002",
            "\u2460\u5B9E\u4F53\uFF1A\u6307\u5BA2\u89C2\u5B58\u5728\u5E76\u53EF\u76F8\u4E92\u533A\u522B\u7684\u4E8B\u7269\uFF0C\u53EF\u4EE5\u662F\u5177\u4F53\u7684\u4EBA\u3001\u4E8B\u3001\u7269\uFF08\u7528\u77E9\u5F62\u8868\u793A\uFF09\u3002",
            "\u2461\u5C5E\u6027\uFF1A\u6307\u5B9E\u4F53\u6240\u5177\u6709\u7684\u67D0\u4E2A\u7279\u6027\uFF0C\u4E00\u4E2A\u5B9E\u4F53\u53EF\u4EE5\u7531\u82E5\u5E72\u4E2A\u5C5E\u6027\u6765\u523B\u753B\uFF08\u7528\u692D\u5706\u8868\u793A\uFF09\u3002",
            "\u2462\u8054\u7CFB\uFF1A\u6307\u5B9E\u4F53\u5185\u90E8\u6216\u5916\u90E8\u4E4B\u95F4\u7684\u8054\u7CFB\uFF0C\u6709 1 \u5BF9 1\u30011 \u5BF9\u591A\u548C\u591A\u5BF9\u591A\u591A\u79CD\u7C7B\u578B\uFF08\u7528\u83F1\u5F62\u8868\u793A\uFF09\u3002"
          ],
          samples: []
        },
        {
          id: "t1-g2",
          title: "E-R \u56FE\u7684\u8054\u7CFB",
          method: [
            "\u2460\u4E00\u5BF9\u4E00\u8054\u7CFB\uFF081\uFF1A1\uFF09\uFF1A\u5BF9\u4E8E\u5B9E\u4F53\u96C6 A \u4E2D\u7684\u6BCF\u4E00\u4E2A\u5B9E\u4F53\uFF0C\u5B9E\u4F53\u96C6 B \u4E2D\u81F3\u591A\u6709\u4E00\u4E2A\uFF08\u4E5F\u53EF\u4EE5\u6CA1\u6709\uFF09\u5B9E\u4F53\u4E0E\u4E4B\u8054\u7CFB\uFF0C\u53CD\u4E4B\u4EA6\u7136\u3002",
            "\u2461\u4E00\u5BF9\u591A\u8054\u7CFB\uFF081\uFF1AN\uFF09\uFF1A\u82E5 A \u4E2D\u6BCF\u4E00\u4E2A\u503C\u5728 B \u4E2D\u6709\u591A\u4E2A\u5B9E\u4F53\u503C\u4E0E\u4E4B\u5BF9\u5E94\uFF0C\u53CD\u4E4B B \u4E2D\u6BCF\u4E00\u4E2A\u5B9E\u4F53\u503C\u5728 A \u4E2D\u81F3\u591A\u6709\u4E00\u4E2A\u5B9E\u4F53\u503C\u4E0E\u4E4B\u5BF9\u5E94\u3002",
            "\u2462\u591A\u5BF9\u591A\u8054\u7CFB\uFF08M\uFF1AN\uFF09\uFF1A\u82E5 A \u4E2D\u6BCF\u4E00\u4E2A\u5B9E\u4F53\u503C\u5728 B \u4E2D\u6709\u591A\u4E2A\u5B9E\u4F53\u503C\u4E0E\u4E4B\u5BF9\u5E94\uFF0C\u53CD\u4E4B\u4EA6\u7136\u3002"
          ],
          samples: []
        },
        {
          id: "t1-g3",
          title: "E-R \u56FE\u7684\u7ED8\u5236",
          method: [
            "\u89E3\u9898\u6B65\u9AA4\uFF1A\u2460\u786E\u5B9A\u6240\u6709\u7684\u5B9E\u4F53\u96C6\u5408\uFF1B\u2461\u9009\u62E9\u5B9E\u4F53\u96C6\u5E94\u5305\u542B\u7684\u5C5E\u6027\uFF1B\u2462\u786E\u5B9A\u5B9E\u4F53\u96C6\u4E4B\u95F4\u7684\u8054\u7CFB\uFF1B\u2463\u786E\u5B9A\u8054\u7CFB\u7684\u7C7B\u578B\u3002"
          ],
          samples: [
            {
              title: "\u4F8B1 \xB7 \u5B66\u6821\u6570\u636E\u5E93\uFF08\u5B66\u751F / \u6559\u5E08 / \u8BFE\u7A0B\uFF09",
              lines: [
                "\u2460\u786E\u5B9A\u6240\u6709\u7684\u5B9E\u4F53\u96C6\u5408\uFF1A\u5B66\u751F\u3001\u6559\u5E08\u3001\u8BFE\u7A0B\uFF1B",
                "\u2461\u9009\u62E9\u5B9E\u4F53\u96C6\u5E94\u5305\u542B\u7684\u5C5E\u6027\uFF1A\u5B66\u751F\uFF08\u5B66\u53F7\u3001\u59D3\u540D\u3001\u5E74\u9F84\uFF09\u3001\u6559\u5E08\uFF08\u804C\u5DE5\u53F7\u3001\u59D3\u540D\u3001\u5E74\u9F84\uFF09\u3001\u8BFE\u7A0B\uFF08\u8BFE\u7A0B\u53F7\u3001\u8BFE\u7A0B\u540D\uFF09\uFF1B",
                "\u2462\u786E\u5B9A\u5B9E\u4F53\u96C6\u4E4B\u95F4\u7684\u8054\u7CFB\uFF1A\u5B66\u751F\u2014\u9009\u8BFE\u2014\u8BFE\u7A0B\u3001\u6559\u5E08\u2014\u8BB2\u6388\u2014\u8BFE\u7A0B\u3001\u6559\u5E08\u2014\u6307\u5BFC\u2014\u5B66\u751F\uFF1B"
              ]
            },
            {
              title: "\u4F8B2 \xB7 \u6C7D\u8F66\u8FD0\u8F93\u516C\u53F8\uFF08\u8F66\u961F / \u8F66\u8F86 / \u53F8\u673A\uFF09",
              lines: []
            }
          ]
        },
        {
          id: "t1-g4",
          title: "\u6D41\u7A0B\u56FE",
          method: [
            "\u6D41\u7A0B\u56FE\u662F\u7528\u4E00\u4E9B\u56FE\u6846\u6765\u8868\u793A\u5404\u79CD\u64CD\u4F5C\uFF0C\u76F4\u89C2\u5F62\u8C61\uFF0C\u6613\u4E8E\u7406\u89E3\u3002",
            "\u4F18\u70B9\uFF1A\u76F4\u89C2\u7B80\u660E\uFF0C\u6613\u4E8E\u7406\u89E3\u3002\u7F3A\u70B9\uFF1A\u4E0D\u53D7\u9650\u5236\uFF0C\u4EFB\u610F\u8DF3\u8F6C\u3002"
          ],
          samples: []
        },
        {
          id: "t1-g5",
          title: "\u7A0B\u5E8F\u8BBE\u8BA1\u7684\u57FA\u672C\u7ED3\u6784",
          method: [
            "\u987A\u5E8F\u7ED3\u6784\uFF1A\u4E00\u79CD\u7EBF\u6027\u3001\u6709\u5E8F\u7684\u7ED3\u6784\uFF0C\u5B83\u4F9D\u6B21\u6267\u884C\u5404\u8BED\u53E5\u6A21\u5757\u3002",
            "\u9009\u62E9\u7ED3\u6784\uFF1A\u6839\u636E\u6761\u4EF6\u6210\u7ACB\u4E0E\u5426\u9009\u62E9\u7A0B\u5E8F\u6267\u884C\u7684\u901A\u8DEF\u3002",
            "\u5FAA\u73AF\u7ED3\u6784\uFF1A\u91CD\u590D\u6267\u884C\u4E00\u4E2A\u6216\u51E0\u4E2A\u6A21\u5757\uFF0C\u76F4\u5230\u6EE1\u8DB3\u67D0\u4E00\u6761\u4EF6\u4E3A\u6B62\u3002"
          ],
          samples: [
            {
              title: "\u4F8B1 \xB7 \u5224\u65AD x \u5947\u5076\u540E\u6C42 s = 3x+2 \u6216 s = 5x",
              answer: "\u5F00\u59CB \u2192 \u8F93\u5165 x \u2192 \u5224\u65AD x \u9664\u4EE5 2 \u4F59\u6570\u662F\u5426\u4E3A 1 \u2192 \u662F\uFF1As=3x+2 / \u5426\uFF1As=5x \u2192 \u8F93\u51FA s \u2192 \u7ED3\u675F",
              lines: [
                "\u7528\u8D77\u6B62\u6846\uFF08\u5F00\u59CB\u3001\u7ED3\u675F\uFF09+ \u8F93\u5165/\u8F93\u51FA\u6846\uFF08\u8F93\u5165 x\u3001\u8F93\u51FA s\uFF09+ \u5904\u7406\u6846\uFF08s=3x+2\u3001s=5x\uFF09+ \u5224\u65AD\u6846\uFF08x mod 2 = 1\uFF1F\uFF09\u62FC\u51FA",
                "\u5947\u5076\u5224\u65AD\u5199\u5728\u5224\u65AD\u6846\u91CC\uFF1Ax mod 2 = 1\uFF08\u6216\u5199\u6210 x%2=1\uFF09",
                "\u4E24\u6761\u5206\u652F\u5404\u81EA\u7B97 s\uFF0C\u6C47\u5408\u540E\u7EDF\u4E00\u8F93\u51FA s"
              ]
            },
            {
              title: "\u4F8B2 \xB7 \u6267\u884C\u6D41\u7A0B\u56FE\uFF0C\u8F93\u5165 x=4.5 \u65F6\u8F93\u51FA i =\uFF08\u3000\u3000\uFF09",
              answer: "i = 4",
              lines: [
                "\u521D\u59CB\uFF1A\u8F93\u5165 x=4.5\uFF0Ci=1",
                "x=x\u22121=3.5\uFF0C3.5<1 \u4E0D\u6210\u7ACB \u2192 i=i+1=2",
                "x=x\u22121=2.5\uFF0C\u4E0D\u6210\u7ACB \u2192 i=3"
              ]
            }
          ]
        },
        {
          id: "t1-g6",
          title: "\u7D2F\u52A0",
          method: [
            "\u7B97\u6CD5\u601D\u60F3\uFF1A\u521D\u59CB\u5316\u4E00\u4E2A\u7D2F\u52A0\u53D8\u91CF\uFF0C\u904D\u5386\u9700\u8981\u7D2F\u52A0\u7684\u6570\u5B57\uFF0C\u5C06\u6BCF\u4E2A\u6570\u5B57\u52A0\u5230\u7D2F\u52A0\u53D8\u91CF\u4E0A\uFF0C\u6700\u540E\u8FD4\u56DE\u7D2F\u52A0\u53D8\u91CF\u7684\u503C\u3002",
            "\u5173\u952E\u8BED\u53E5\uFF1A\u2460i<=n \u2461sum = sum + i \u2462i = i + 1"
          ],
          samples: [
            {
              title: "\u4F8B1 \xB7 \u8BA1\u7B97 1+2+3+4+5 \u7684\u503C",
              answer: "sum = 15",
              lines: [
                "\u2460\u7528 sum \u8868\u793A\u6C42\u548C\uFF0Ci \u8868\u793A\u6570\u636E\u9879\uFF1B",
                "\u2461\u5FAA\u73AF\u6761\u4EF6\u8BBE\u4E3A i<=5\uFF1B\u5728\u5FAA\u73AF\u4E2D\uFF0Csum=sum+i\uFF0Ci=i+1\uFF0C\u5C06 i \u4F9D\u6B21\u7D2F\u52A0\u5230 sum \u4E2D\uFF1B",
                "\u2462\u8F93\u51FA sum\uFF0C\u4E3A\u7D2F\u52A0\u7684\u548C\u3002"
              ]
            },
            {
              title: "\u4F8B2 \xB7 \u8BA1\u7B97 1+2+3+\u2026+n \u7684\u503C",
              answer: "sum = 1+2+\u2026+n = n(n+1)/2",
              lines: [
                "\u5173\u952E\u8BED\u53E5\uFF1A\u2460i<=n \u2461sum=sum+i \u2462i=i+1",
                "\u4E0E\u4F8B1 \u552F\u4E00\u7684\u533A\u522B\u662F\u5FAA\u73AF\u7EC8\u503C\u7531 5 \u6362\u6210\u53D8\u91CF n"
              ]
            },
            {
              title: "\u4F8B3 \xB7 \u5B8C\u5584\u6D41\u7A0B\u56FE\uFF0C\u5B9E\u73B0 1+2+3+\u2026+100 \u7684\u548C",
              answer: "\u2460 s = s + i\u3000\u2461 i = i + 1",
              lines: [
                "\u6D41\u7A0B\uFF1As=0;i=1 \u2192 \u5224\u65AD i<101 \u2192 Y \u8D70 \u2460 \u2192 \u2461 \u2192 \u56DE\u5230\u5224\u65AD \u2192 N \u8F93\u51FA s \u7ED3\u675F",
                "\u2460 \u662F\u7D2F\u52A0\uFF1As = s + i",
                "\u2461 \u662F\u6B65\u8FDB\uFF1Ai = i + 1"
              ]
            }
          ]
        },
        {
          id: "t1-g7",
          title: "\u7D2F\u79EF",
          method: [
            "\u7B97\u6CD5\u601D\u60F3\uFF1A\u521D\u59CB\u5316\u4E00\u4E2A\u7D2F\u79EF\u53D8\u91CF\uFF0C\u904D\u5386\u9700\u8981\u7D2F\u79EF\u7684\u6570\u5B57\uFF0C\u5C06\u6BCF\u4E2A\u6570\u5B57\u4E58\u5230\u7D2F\u79EF\u53D8\u91CF\u4E0A\uFF0C\u6700\u540E\u8FD4\u56DE\u7D2F\u79EF\u53D8\u91CF\u7684\u503C\u3002",
            "\u5173\u952E\u8BED\u53E5\uFF1A\u2460i<=n \u2461f = f * i \u2462i = i + 1"
          ],
          samples: [
            {
              title: "\u4F8B1 \xB7 \u8BA1\u7B97 1\xD72\xD73\xD74\xD75\uFF085!\uFF09\u7684\u503C",
              answer: "f = 120",
              lines: [
                "\u2460\u7528 f \u8868\u793A\u7D2F\u79EF\uFF0Ci \u8868\u793A\u6570\u636E\u9879\uFF1B",
                "\u2461\u5FAA\u73AF\u6761\u4EF6\u8BBE\u4E3A i<=5\uFF1B\u5728\u5FAA\u73AF\u4E2D\uFF0Cf=f*i\uFF0Ci=i+1\uFF1B\u5219\u5C06 i \u4F9D\u6B21\u7D2F\u4E58\u5230 f \u4E2D\uFF1B",
                "\u2462\u8F93\u51FA f\uFF0C\u4E3A 5 \u7684\u9636\u4E58\u3002"
              ]
            },
            {
              title: "\u4F8B2 \xB7 \u8BA1\u7B97 1\xD72\xD73\xD7\u2026\xD7n\uFF08n!\uFF09\u7684\u503C",
              answer: "f = n!\uFF0C\u521D\u503C f=1",
              lines: [
                "\u5173\u952E\u8BED\u53E5\uFF1A\u2460i<=n \u2461f=f*i \u2462i=i+1",
                "\u7D2F\u4E58\u521D\u503C\u5FC5\u987B\u662F 1\uFF08\u5199 0 \u4F1A\u6C38\u8FDC\u5F97 0\uFF09"
              ]
            },
            {
              title: "\u4F8B3 \xB7 \u5B8C\u5584\u6D41\u7A0B\u56FE\uFF0C\u5B9E\u73B0 1*2*3*4*5*6*7*8*9 \u7684\u79EF",
              answer: "\u2460 i <= 9\u3000\u2461 f = f * i",
              lines: [
                "\u6D41\u7A0B\uFF1Af=1;i=1 \u2192 \u5224\u65AD \u2460 \u2192 Y \u8D70 \u2461 \u2192 i=i+1 \u2192 \u56DE\u5230\u5224\u65AD \u2192 N \u8F93\u51FA f",
                "\u2460 \u662F\u5FAA\u73AF\u6761\u4EF6\uFF1Ai <= 9",
                "\u2461 \u662F\u7D2F\u4E58\uFF1Af = f * i"
              ]
            }
          ]
        },
        {
          id: "t1-g8",
          title: "\u987A\u5E8F\u67E5\u627E",
          method: [
            "\u7B97\u6CD5\u601D\u60F3\uFF1A\u4ECE\u7B2C 1 \u4E2A\u5143\u7D20\u5F00\u59CB\uFF0C\u4F9D\u6B21\u6BD4\u8F83\uFF0C\u76F4\u5230\u627E\u5230\u6216\u67E5\u627E\u5931\u8D25\u3002",
            "\u4F18\u70B9\uFF1A\u7B80\u5355\uFF0C\u9002\u5408\u65E0\u5E8F\u4E14\u5143\u7D20\u5C11\u7684\u5E8F\u5217\uFF1B\u7F3A\u70B9\uFF1A\u6BD4\u8F83\u6B21\u6570\u8F83\u591A\uFF0C\u6548\u7387\u8F83\u4F4E\u3002",
            "n \u4E2A\u6570\u7684\u5E73\u5747\u67E5\u627E\u6B21\u6570\u4E3A (n+1)/2\u3002",
            "\u5173\u952E\u8BED\u53E5\uFF1A\u2460i<=n \u2461x == a[i] \u2462i = i + 1"
          ],
          samples: [
            {
              title: "\u4F8B1 \xB7 \u67E5\u627E 15 \u662F\u5426\u5728\u6570\u7EC4 a[1]\u2014a[8] \u4E2D",
              answer: "\u627E\u5230\u4E86\uFF0C\u5728\u4E0B\u6807 3 \u7684\u4F4D\u7F6E\uFF0C\u5171\u6BD4\u8F83 3 \u6B21",
              lines: [
                "\u2460\u7528 i \u8868\u793A\u6570\u636E\u9879\uFF1B",
                "\u2461\u5FAA\u73AF\u6761\u4EF6\u8BBE\u4E3A i<=8\uFF1B\u5728\u5FAA\u73AF\u4E2D\uFF0C\u4F9D\u6B21\u6BD4\u8F83\uFF0C\u82E5\u76F8\u7B49\u5219\u67E5\u627E\u6210\u529F\uFF0C\u5426\u5219\u6BD4\u8F83\u4E0B\u4E00\u4E2A\u6570\uFF0C\u76F4\u5230\u627E\u5230\u6216\u67E5\u627E\u5931\u8D25\u3002",
                "\u6570\u7EC4\u4E3A 3\u30015\u300115\u30016\u300110\u30011\u30017\u300118\uFF1Ai=1 \u6BD4 3\u3001i=2 \u6BD4 5\u3001i=3 \u6BD4 15 \u2192 \u76F8\u7B49\uFF0C\u6210\u529F"
              ]
            },
            {
              title: "\u4F8B2 \xB7 \u67E5\u627E x \u662F\u5426\u5728\u6570\u7EC4 a[1]\u2014a[n] \u4E2D",
              answer: "\u5173\u952E\u8BED\u53E5\uFF1A\u2460i<=n \u2461x==a[i] \u2462i=i+1",
              lines: [
                "\u628A\u4F8B1 \u7684\u5177\u4F53\u503C\u6362\u6210\u53D8\u91CF\uFF1A\u6570\u7EC4\u89C4\u6A21 n\u3001\u76EE\u6807\u503C x",
                "\u5FAA\u73AF\u4F53\u91CC\u5148\u5224\u65AD x==a[i]\uFF0C\u76F8\u7B49\u8F93\u51FA\u300C\u627E\u5230\u4E86\u300D\uFF0C\u5426\u5219 i=i+1 \u7EE7\u7EED"
              ]
            },
            {
              title: "\u4F8B3 \xB7 \u5B8C\u5584\u6D41\u7A0B\u56FE\uFF0C\u5B9E\u73B0\u67E5\u627E m \u662F\u5426\u5728\u6570\u7EC4 a[1]\u2014a[k] \u4E2D",
              answer: "\u2460 i <= k\u3000\u2461 i = i + 1",
              lines: [
                "\u6D41\u7A0B\uFF1A\u8F93\u5165 m\u3001\u6570\u7EC4 \u2192 i=1 \u2192 \u5224\u65AD \u2460 \u2192 Y \u5224\u65AD m==a[i] \u2192 Y \u8F93\u51FA\u627E\u5230\u4E86 / N \u8D70 \u2461 \u2192 \u56DE\u5230\u5224\u65AD",
                "\u2460 \u662F\u5FAA\u73AF\u8FB9\u754C\uFF1Ai <= k",
                "\u2461 \u662F\u6B65\u8FDB\uFF1Ai = i + 1"
              ]
            }
          ]
        },
        {
          id: "t1-g9",
          title: "\u4E8C\u5206\u67E5\u627E\uFF08\u6298\u534A\u67E5\u627E\uFF09",
          method: [
            "\u7B97\u6CD5\u601D\u60F3\uFF1A\u5C06\u6709\u5E8F\u6570\u7EC4\u5206\u6210\u4E24\u534A\uFF0C\u6BD4\u8F83\u4E2D\u95F4\u5143\u7D20\u4E0E\u76EE\u6807\u503C\uFF0C\u5982\u679C\u76F8\u7B49\u5219\u67E5\u627E\u6210\u529F\uFF0C\u5426\u5219\u6839\u636E\u6BD4\u8F83\u7ED3\u679C\u5728\u6570\u7EC4\u7684\u5DE6\u534A\u90E8\u5206\u6216\u53F3\u534A\u90E8\u5206\u7EE7\u7EED\u8FDB\u884C\u67E5\u627E\uFF0C\u76F4\u5230\u627E\u5230\u76EE\u6807\u503C\u6216\u67E5\u627E\u5931\u8D25\u3002",
            "\u4F18\u70B9\uFF1A\u6BD4\u8F83\u6B21\u6570\u5C11\uFF0C\u67E5\u627E\u901F\u5EA6\u5FEB\u3002\u7F3A\u70B9\uFF1A\u5FC5\u987B\u662F\u6709\u5E8F\u6570\u7EC4\u3002",
            "\u987A\u5E8F\u67E5\u627E\u5E73\u5747\u82B1\u8D39\u65F6\u95F4 t = (n+1)/2\uFF1B\u4E8C\u5206\u6CD5\u5E73\u5747\u82B1\u8D39\u65F6\u95F4 t = log\u2082n\u3002",
            "\u5173\u952E\u8BED\u53E5\uFF1A\u2460M = Int((L+R)/2) \u2461R = M\u22121 \u2462L = M+1"
          ],
          samples: [
            {
              title: "\u4F8B1 \xB7 \u67E5\u627E 15 \u662F\u5426\u5728\u5347\u5E8F\u6570\u7EC4 a[1]\u2014a[7] \u4E2D",
              answer: "\u672A\u627E\u5230\uFF08\u4F9D\u6B21\u6BD4\u8F83\u4E86 a[4]=4\u3001a[6]=6\u3001a[7]=7\uFF0C\u5171 3 \u6B21\uFF09",
              lines: [
                "\u2460\u8BBE\u7F6E\u4E0B\u6807 L\u3001R\u3001M\u3002",
                "\u2461\u5224\u65AD 15==a[M]\uFF0C\u662F\u5219\u627E\u5230\uFF0C\u5426\u5219\u4E0B\u4E00\u6B65\u3002",
                "\u2462\u5224\u65AD 15<a[M]\uFF0C\u662F\u5219 15 \u5728 L \u548C M-1 \u4E4B\u95F4\uFF0C\u4EE4 R=M-1\uFF1B\u5426\u5219 15 \u5728 M+1 \u548C R \u4E4B\u95F4\uFF0C\u4EE4 L=M+1\u3002"
              ]
            },
            {
              title: "\u4F8B2 \xB7 \u67E5\u627E x \u662F\u5426\u5728\u5347\u5E8F\u6570\u7EC4 a[1]\u2014a[n] \u4E2D",
              answer: "\u5173\u952E\u8BED\u53E5\uFF1A\u2460M=Int((L+R)/2) \u2461R=M\u22121 \u2462L=M+1",
              lines: [
                "\u628A\u4F8B1 \u7684\u5177\u4F53\u503C\u6362\u6210\u53D8\u91CF\uFF1A\u6570\u7EC4\u89C4\u6A21 n\u3001\u76EE\u6807\u503C x",
                "\u6298\u534A\u53D6\u4E2D\uFF1AM=Int((L+R)/2)\uFF08\u6CE8\u610F\u53D6\u6574\uFF09"
              ]
            },
            {
              title: "\u4F8B3 \xB7 \u5B8C\u5584\u6D41\u7A0B\u56FE\uFF0C\u5B9E\u73B0\u4E8C\u5206\u67E5\u627E m \u662F\u5426\u5728\u5347\u5E8F\u6570\u7EC4 a[1]\u2014a[k] \u4E2D",
              answer: "\u2460 m == a[M]\u3000\u2461 L = M + 1",
              lines: [
                "\u6D41\u7A0B\uFF1AL=1;R=k \u2192 M=Int((L+R)/2) \u2192 \u5224\u65AD \u2460 \u2192 Y \u8F93\u51FA\u627E\u5230\u4E86 / N \u5224\u65AD m<a[M] \u2192 Y R=M-1 / N \u8D70 \u2461 \u2192 \u5224\u65AD L<=R",
                "\u2460 \u662F\u6BD4\u8F83\u4E2D\u70B9\u503C\uFF1Am == a[M]",
                "\u2461 \u662F\u5F80\u53F3\u534A\u533A\uFF1AL = M + 1"
              ]
            }
          ]
        },
        {
          id: "t1-g10",
          title: "\u5192\u6CE1\u6392\u5E8F",
          method: [
            "\u7B97\u6CD5\u601D\u60F3\uFF1A\u4E0D\u65AD\u6BD4\u8F83\u76F8\u90BB\u7684\u4E24\u4E2A\u5143\u7D20\uFF0C\u82E5\u5347\u5E8F\uFF0C\u5219\u5C06\u5927\u6570\u4EA4\u6362\u5230\u53F3\u4FA7\u3002\u5192\u6CE1\u6392\u5E8F\u9700\u8981\u4E24\u5C42\u5FAA\u73AF\uFF0C\u5916\u5C42\u63A7\u5236\u5192\u6CE1\u7684\u8D9F\u6570\uFF0C\u5185\u5C42\u63A7\u5236\u6BCF\u8D9F\u7684\u6B21\u6570\u3002",
            "\u4F18\u70B9\uFF1A\u5B9E\u73B0\u7B80\u5355\u3001\u7A33\u5B9A\u6392\u5E8F\u3002\u7F3A\u70B9\uFF1A\u6570\u636E\u91CF\u5927\u65F6\uFF0C\u6548\u7387\u8F83\u4F4E\u3002",
            "\u5173\u952E\u8BED\u53E5\uFF1A\u2460i<=n\u22121 \u2461j<=n\u2212i \u2462t=a[j]; a[j]=a[j+1]; a[j+1]=t",
            "\u6BD4\u8F83\u603B\u6B21\u6570 = (n\u22121)\xD7n\xF72\u3002\u4F8B\uFF1A10 \u4E2A\u5143\u7D20\uFF0C9\xD710\xF72 = 45 \u6B21\u3002"
          ],
          samples: [
            {
              title: "\u4F8B1 \xB7 \u5192\u6CE1\u6CD5\u5347\u5E8F\u6392\u5217\u6570\u7EC4 3, 5, 9, 16, 2, 6",
              answer: "2, 3, 5, 6, 9, 16",
              lines: [
                "\u2460\u8BBE\u7F6E\u8D9F\u6570 i\u3001\u7B2C i \u8D9F\u7684\u6B21\u6570 j\u3002",
                "\u2461\u6BCF\u8D9F\u6BD4\u8F83 6-i \u6B21\uFF0C\u4F9D\u6B21\u5224\u65AD\u76F8\u90BB\u4E24\u6570\uFF0Ca[j]>a[j+1] \u4E3A\u771F\uFF0C\u5219\u5C06\u4E24\u6570\u4E92\u6362\u3002",
                "\u2462\u8D9F\u6570\u8FBE\u5230\u7B2C 5 \u8D9F\u65F6\u7ED3\u675F\u6392\u5E8F\u3002"
              ]
            },
            {
              title: "\u4F8B2 \xB7 \u5192\u6CE1\u6CD5\u5347\u5E8F\u6392\u5217\u6570\u7EC4 a[1]\u2014a[n]",
              answer: "\u8D9F\u6570 i=n\u22121\uFF1B\u6BCF\u8D9F\u6BD4\u8F83\u6B21\u6570 = \u4E2A\u6570 n \u2212 \u8D9F\u6570 i",
              lines: [
                "\u5173\u952E\u8BED\u53E5\uFF1A\u2460i<=n-1 \u2461j<=n-i \u2462t=a[j];a[j]=a[j+1];a[j+1]=t;",
                "\u6BD4\u8F83\u603B\u6B21\u6570=(n-1)\xD7n\xF72\uFF0C\u5373\u4F7F (n-1)+(n-2)+\u2026+2+1",
                "\u4F8B\u5982\uFF1A10 \u4E2A\u5143\u7D20\uFF0C\u5192\u6CE1\u6392\u5E8F\u9700\u8981\u6BD4\u8F83 9\xD710\xF72=45 \u6B21"
              ]
            },
            {
              title: "\u4F8B3 \xB7 \u5B8C\u5584\u6D41\u7A0B\u56FE\uFF0C\u7528\u5192\u6CE1\u6CD5\u5347\u5E8F\u6392\u5E8F\u6570\u7EC4 a\uFF08a[1]\u2014a[k]\uFF09",
              answer: "\u2460 j <= k \u2212 i\u3000\u2461 t=a[j]; a[j]=a[j+1]; a[j+1]=t",
              lines: [
                "\u5916\u5C42 i<=k-1 \u63A7\u5236\u8D9F\u6570\uFF0C\u5185\u5C42\u5224\u65AD \u2460 \u63A7\u5236\u6BCF\u8D9F\u6B21\u6570",
                "\u2461 \u662F\u4EA4\u6362\u4E09\u4E2A\u8BED\u53E5\uFF1At=a[j]; a[j]=a[j+1]; a[j+1]=t"
              ]
            }
          ]
        },
        {
          id: "t1-g11",
          title: "\u66F4\u591A\u5B9E\u4F8B",
          method: [
            "\u672C\u8282\u662F\u628A\u524D\u9762\u51E0\u8282\u6DF7\u8D77\u6765\u8003\uFF1A\u7ED9\u6D41\u7A0B\u56FE\u8BF4\u529F\u80FD\u3001\u7ED9\u6D41\u7A0B\u56FE\u7B97\u7ED3\u679C\u3001\u7ED9\u8981\u6C42\u5B8C\u5584\u6D41\u7A0B\u56FE\u3001\u7ED9\u8981\u6C42\u81EA\u5DF1\u753B\u6D41\u7A0B\u56FE\u3002"
          ],
          samples: [
            {
              title: "\u4F8B1 \xB7 \u539F\u59CB\u6570\u636E 8, 6, 9, 2, 3, 7\uFF0C\u6309\u5192\u6CE1\u6392\u5E8F\u7B97\u6CD5\u9012\u589E\u6392\u5E8F\uFF0C\u524D 5 \u8F6E\u7684\u6BD4\u8F83\u7ED3\u679C",
              answer: "\u7B2C1\u8F6E 6 8 2 3 7 9 \uFF5C\u7B2C2\u8F6E 6 2 3 7 8 9 \uFF5C\u7B2C3\u8F6E 2 3 6 7 8 9 \uFF5C\u7B2C4\u8F6E 2 3 6 7 8 9\uFF08\u65E0\u4EA4\u6362\uFF09\uFF5C\u7B2C5\u8F6E 2 3 6 7 8 9\uFF08\u65E0\u4EA4\u6362\uFF09",
              lines: [
                "\u6BCF\u8F6E\u628A\u5F53\u524D\u672A\u6392\u597D\u7684\u6700\u5927\u503C\u5192\u5230\u53F3\u4FA7",
                "\u7B2C1\u8F6E\uFF1A8\u21946\u30019\u21942\u30019\u21943\u30019\u21947 \u2192 6 8 2 3 7 9",
                "\u7B2C2\u8F6E\uFF1A8\u21942\u30018\u21943\u30018\u21947 \u2192 6 2 3 7 8 9"
              ]
            },
            {
              title: "\u4F8B2 \xB7 \u8BFB\u6D41\u7A0B\u56FE\uFF1A\uFF081\uFF09\u529F\u80FD\u662F\uFF08\u3000\u3000\uFF09\uFF1B\uFF082\uFF09\u6700\u540E\u8F93\u51FA\uFF08\u3000\u3000\uFF09",
              answer: "\uFF081\uFF09\u6C42 1+3+5+7+9 \u7684\u548C\uFF08i \u6BCF\u6B21\u52A0 2\uFF0C\u76F4\u5230 i>10\uFF09\u3000\uFF082\uFF09s = 25",
              lines: [
                "s=0;i=1 \u2192 s=s+i \u2192 i=i+2 \u2192 \u5224\u65AD i>10 \u2192 N \u7EE7\u7EED / Y \u8F93\u51FA s",
                "\u7D2F\u52A0 1+3+5+7+9 = 25"
              ]
            },
            {
              title: "\u4F8B3 \xB7 \u8BFB\u6D41\u7A0B\u56FE\uFF1A\uFF081\uFF09\u529F\u80FD\u662F\uFF08\u3000\u3000\uFF09\uFF1B\uFF082\uFF09\u5F53 n=4 \u65F6\u8F93\u51FA\uFF08\u3000\u3000\uFF09",
              answer: "\uFF081\uFF09\u6C42 n \u7684\u9636\u4E58 n!\u3000\uFF082\uFF09n=4 \u65F6\u8F93\u51FA 24",
              lines: [
                "s=1;i=1 \u2192 \u5224\u65AD i<=n \u2192 Y: s=s*i\u3001i=i+1 \u2192 N \u8F93\u51FA s",
                "n=4\uFF1A1\xD72\xD73\xD74 = 24"
              ]
            }
          ]
        }
      ]
    },
    {
      id: "t2",
      title: "\u8BA1\u7B97\u9898\u4E13\u9879",
      groups: [
        {
          id: "t2-g1",
          title: "\u8FDB\u5236\u8F6C\u6362",
          method: [
            "\u975E 10\u219210\uFF1A\u6309\u4F4D\u6743\u5C55\u5F00\uFF0C\u5404\u4F4D\u6570\u5B57\u4E58\u5BF9\u5E94\u4F4D\u6743\u540E\u6C42\u548C\uFF082 \u8F6C 10 \u53EF\u7528\u62FC\u51D1\u6CD5\uFF09",
            "10\u2192\u975E 10\uFF1A\u6574\u6570\u90E8\u5206\u300C\u9664\u57FA\u6570\u53D6\u4F59\uFF0C\u81EA\u4E0B\u800C\u4E0A\u300D\uFF1B\u5C0F\u6570\u90E8\u5206\u300C\u4E58\u57FA\u6570\u53D6\u6574\uFF0C\u81EA\u4E0A\u800C\u4E0B\u300D",
            "2 \u4E0E 8 \u4E92\u8F6C\u7528 421 \u6CD5\uFF1B2 \u4E0E 16 \u4E92\u8F6C\u7528 8421 \u6CD5\uFF1B8 \u4E0E 16 \u4E92\u8F6C\u5148\u8F6C\u6210 2 \u8FDB\u5236\u518D\u8F6C\u76EE\u6807",
            "\u975E\u5E38\u89C4\u8FDB\u5236\uFF1AA \u8FDB\u5236\u5148\u8F6C\u5341\u8FDB\u5236\uFF0C\u518D\u7531\u5341\u8FDB\u5236\u8F6C B \u8FDB\u5236"
          ],
          samples: [
            {
              title: "11010B =\uFF08\u3000\u3000\uFF09D",
              answer: "26",
              lines: [
                "\u6309\u4F4D\u6743\u5C55\u5F00\uFF1A1\xD72\u2074 + 1\xD72\xB3 + 0\xD72\xB2 + 1\xD72\xB9 + 0\xD72\u2070 = 16 + 8 + 2 = 26"
              ]
            },
            {
              title: "65.4Q =\uFF08\u3000\u3000\uFF09D",
              answer: "53.5",
              lines: [
                "\u6574\u6570\u90E8\u5206\uFF1A6\xD78 + 5 = 53",
                "\u5C0F\u6570\u90E8\u5206\uFF1A4\xD78\u207B\xB9 = 4/8 = 0.5",
                "53 + 0.5 = 53.5"
              ]
            },
            {
              title: "78.8H =\uFF08\u3000\u3000\uFF09D",
              answer: "120.5",
              lines: [
                "\u6574\u6570\u90E8\u5206\uFF1A7\xD716 + 8 = 112 + 8 = 120",
                "\u5C0F\u6570\u90E8\u5206\uFF1A8\xD716\u207B\xB9 = 8/16 = 0.5",
                "120 + 0.5 = 120.5"
              ]
            }
          ]
        },
        {
          id: "t2-g2",
          title: "\u4E8C\u8FDB\u5236\u7684\u8FD0\u7B97",
          method: [
            "\u7B97\u672F\u8FD0\u7B97\uFF1A\u9022 2 \u8FDB 1\uFF0C\u501F 1 \u5F53 2",
            "\u4E0E\uFF1A\u9047 0 \u5219 0\uFF0C\u5168 1 \u4E3A 1\uFF1B\u6216\uFF1A\u9047 1 \u5219 1\uFF0C\u5168 0 \u4E3A 0\uFF1B\u5F02\u6216\uFF1A\u76F8\u5F02\u4E3A 1\uFF0C\u76F8\u540C\u4E3A 0"
          ],
          samples: [
            {
              title: "101101B + 110111B =\uFF08\u3000\u3000\uFF09B",
              answer: "1100100",
              lines: [
                "\u8F6C\u5341\u8FDB\u5236\uFF1A45 + 55 = 100",
                "100 \u8F6C\u4E8C\u8FDB\u5236\uFF1A64+32+4 \u2192 1100100"
              ]
            },
            {
              title: "10100B \u2212 101B =\uFF08\u3000\u3000\uFF09B",
              answer: "1111",
              lines: [
                "\u8F6C\u5341\u8FDB\u5236\uFF1A20 \u2212 5 = 15",
                "15 \u8F6C\u4E8C\u8FDB\u5236\uFF1A1111"
              ]
            },
            {
              title: "\uFF08101101\uFF09\u2082 \u2227\uFF08110111\uFF09\u2082 =\uFF08\u3000\u3000\uFF09\u2082",
              answer: "100101",
              lines: [
                "\u9010\u4F4D\u4E0E\uFF1A1\u22271=1\uFF0C0\u22271=0\uFF0C1\u22270=0\uFF0C1\u22271=1\uFF0C0\u22271=0\uFF0C1\u22271=1",
                "\u7ED3\u679C 100101\uFF08\u5341\u8FDB\u5236 37\uFF0C\u9A8C\u7B97 45 \u2227 55 = 37\uFF09"
              ]
            }
          ]
        },
        {
          id: "t2-g3",
          title: "\u4FE1\u606F\u5355\u4F4D\u7684\u6362\u7B97",
          method: [
            "1B = 8b\uFF1B1KB = 1024B\uFF1B1MB = 1024KB\uFF1B1GB = 1024MB\uFF1B1TB = 1024GB\uFF1B1PB = 1024TB\uFF1B1EB = 1024PB\uFF1B1ZB = 1024EB"
          ],
          samples: [
            {
              title: "8B =\uFF08\u3000\u3000\uFF09b",
              answer: "64",
              lines: [
                "1B = 8b",
                "8 \xD7 8 = 64b"
              ]
            },
            {
              title: "2\xB3\u2070 \u5B57\u8282 =\uFF08\u3000\u3000\uFF09GB",
              answer: "1",
              lines: [
                "1GB = 2\xB3\u2070 B",
                "2\xB3\u2070 \xF7 2\xB3\u2070 = 1GB"
              ]
            }
          ]
        },
        {
          id: "t2-g4",
          title: "\u5185\u5B58\u5BB9\u91CF\u7684\u8BA1\u7B97",
          method: [
            "\u5185\u5B58\u5BB9\u91CF\uFF08\u5B57\u8282\uFF09= \u672B\u5730\u5740 \u2212 \u9996\u5730\u5740 + 1",
            "n \u6839\u5730\u5740\u603B\u7EBF \u2192 \u5185\u5B58\u5BB9\u91CF = 2\u207F \u5B57\u8282",
            "\u672B\u5730\u5740 = \u9996\u5730\u5740 + \u5BB9\u91CF\uFF08\u5B57\u8282\uFF09\u2212 1",
            "\u5148\u6309\u5341\u8FDB\u5236\u7B97\uFF0C\u518D\u8F6C\u5341\u516D\u8FDB\u5236\uFF1B\u5BB9\u91CF\u6309 2 \u7684\u5E42\u6362\u7B97\u6210 KB / MB / GB"
          ],
          samples: [
            {
              title: "\u5730\u5740\u8303\u56F4\u4E3A 1000H\u20144FFFH \u7684\u5B58\u50A8\u7A7A\u95F4\u4E3A\u591A\u5C11 KB\uFF1F",
              answer: "16KB",
              lines: [
                "\u5BB9\u91CF = \u672B\u5730\u5740 \u2212 \u9996\u5730\u5740 + 1 = 4FFFH \u2212 1000H + 1 = 4000H",
                "4000H = 4\xD716\xB3 = 4\xD74096 = 16384 B",
                "16384 \xF7 1024 = 16KB"
              ]
            },
            {
              title: "\u5730\u5740\u8303\u56F4\u4E3A 1000H\u20144FFFH \u7684\u5730\u5740\u603B\u7EBF\u4E3A\u591A\u5C11\u6839\uFF1F",
              answer: "14 \u6839",
              lines: [
                "\u5BB9\u91CF 16384 B = 2\xB9\u2074",
                "n \u6839\u5730\u5740\u603B\u7EBF\u5BF9\u5E94 2\u207F \u5B57\u8282\uFF0C\u6240\u4EE5 n = 14"
              ]
            },
            {
              title: "\u5047\u8BBE\u67D0\u53F0\u5F0F\u8BA1\u7B97\u673A\u5185\u5B58\u5BB9\u91CF\u4E3A 1KB\uFF0C\u6C42\u5176\u6700\u540E\u4E00\u4E2A\u5B57\u8282\u7684\u5730\u5740\uFF1F",
              answer: "3FFH",
              lines: [
                "1KB = 1024 B\uFF0C\u5730\u5740\u4ECE 000H \u8D77\u7F16\u5230 1023",
                "1024 \u2212 1 = 1023 = 3FFH"
              ]
            }
          ]
        },
        {
          id: "t2-g5",
          title: "\u539F\u3001\u53CD\u3001\u8865\u7801\u7684\u8BA1\u7B97",
          method: [
            "\u771F\u503C\uFF1A\u6570\u503C\u7684\u5B9E\u9645\u503C\uFF0C\u542B\u7B26\u53F7\u4E0E\u6570\u503C\u90E8\u5206",
            "\u6B63\u6570\uFF1A\u539F\u7801 = \u53CD\u7801 = \u8865\u7801",
            "\u8D1F\u6570\uFF1A\u539F\u7801\u7B26\u53F7\u4F4D\u4E3A 1\uFF0C\u5176\u4F59\u4F4D\u53D6\u7EDD\u5BF9\u503C\u7684\u4E8C\u8FDB\u5236\uFF1B\u53CD\u7801\u7B26\u53F7\u4F4D\u4E0D\u53D8\u3001\u5176\u4F59\u6309\u4F4D\u53D6\u53CD\uFF1B\u8865\u7801 = \u53CD\u7801 + 1",
            "\u5DF2\u77E5\u8865\u7801\u6C42\u771F\u503C\uFF1A\u8D1F\u6570\u5148\u51CF 1 \u518D\u6309\u4F4D\u53D6\u53CD\uFF08\u6216\u6574\u4F53\u53D6\u53CD\u52A0 1\uFF09\uFF0C\u518D\u52A0\u8D1F\u53F7"
          ],
          samples: [
            {
              title: "\u5047\u5B9A\u673A\u5668\u5B57\u957F\u4E3A 8 \u4E2A\u4E8C\u8FDB\u5236\u4F4D\uFF0C\u8BF7\u5199\u51FA\u5341\u8FDB\u5236\u6570 \u221263 \u7684\u539F\u7801\u3001\u53CD\u7801\u548C\u8865\u7801\u3002",
              answer: "\u539F\u7801 1011 1111\uFF1B\u53CD\u7801 1100 0000\uFF1B\u8865\u7801 1100 0001",
              lines: [
                "|\u221263| = 63 = 011 1111\uFF087 \u4F4D\uFF09\uFF0C\u7B26\u53F7\u4F4D\u8865 1 \u2192 \u539F\u7801 1011 1111",
                "\u53CD\u7801\uFF1A\u7B26\u53F7\u4F4D\u4E0D\u53D8\uFF0C\u5176\u4F59\u6309\u4F4D\u53D6\u53CD \u2192 1100 0000",
                "\u8865\u7801\uFF1A\u53CD\u7801 + 1 \u2192 1100 0001"
              ]
            },
            {
              title: "\u5DF2\u77E5\u8865\u7801\u4E3A 10110101\uFF0C\u6C42\u5176\u771F\u503C\u7684\u5341\u8FDB\u5236\u5F62\u5F0F\u3002",
              answer: "\u221275",
              lines: [
                "\u7B26\u53F7\u4F4D\u4E3A 1\uFF0C\u662F\u8D1F\u6570",
                "\u8865\u7801\u53D6\u53CD\u52A0 1\uFF1A0100 1010 + 1 = 0100 1011 = 75",
                "\u771F\u503C \u221275"
              ]
            }
          ]
        },
        {
          id: "t2-g6",
          title: "\u72B6\u6001\u6570\u7684\u8BA1\u7B97",
          method: [
            "n \u4F4D\u4E8C\u8FDB\u5236\u53EF\u8868\u793A 2\u207F \u79CD\u72B6\u6001",
            "n \u4F4D R \u8FDB\u5236\u53EF\u8868\u793A R\u207F \u79CD\u72B6\u6001"
          ],
          samples: [
            {
              title: "\u8981\u8868\u793A 14 \u79CD\u72B6\u6001\uFF0C\u9700\u8981\u81F3\u5C11\uFF08\u3000\u3000\uFF09\u4F4D\u4E8C\u8FDB\u5236\u6570\u3002",
              answer: "4",
              lines: [
                "2\xB3 = 8 < 14\uFF0C2\u2074 = 16 \u2265 14",
                "\u81F3\u5C11 4 \u4F4D"
              ]
            },
            {
              title: "3 \u4F4D 16 \u8FDB\u5236\u6570\uFF0C\u5206\u522B\u53EF\u4EE5\u7528\uFF08\u3000\u3000\uFF09\u4F4D\u516B\u8FDB\u5236\u3001\uFF08\u3000\u3000\uFF09\u4F4D\u4E8C\u8FDB\u5236\u6570\u8868\u793A\u3002\uFF08\u4EE5\u4E0A\u5747\u4E3A\u65E0\u7B26\u53F7\u6570\uFF09",
              answer: "4 \u4F4D\u516B\u8FDB\u5236\uFF1B12 \u4F4D\u4E8C\u8FDB\u5236",
              lines: [
                "3 \u4F4D\u5341\u516D\u8FDB\u5236\u53EF\u8868\u793A 16\xB3 = 4096 \u79CD\u72B6\u6001",
                "\u516B\u8FDB\u5236\uFF1A8\xB3 = 512 < 4096 \u2264 8\u2074 = 4096 \u2192 4 \u4F4D",
                "\u4E8C\u8FDB\u5236\uFF1A2\xB9\xB2 = 4096 \u2192 12 \u4F4D"
              ]
            }
          ]
        },
        {
          id: "t2-g7",
          title: "\u53D6\u503C\u8303\u56F4\u7684\u8BA1\u7B97",
          method: [
            "n \u4F4D\u65E0\u7B26\u53F7\u4E8C\u8FDB\u5236\uFF1A0 ~ 2\u207F\u22121",
            "n \u4F4D\u6709\u7B26\u53F7\u4E8C\u8FDB\u5236\uFF1A\u22122\u207F\u207B\xB9 ~ +2\u207F\u207B\xB9\u22121",
            "\u5C0F\u6570\u70B9\u5411\u53F3\u79FB n \u4F4D = \u6570\u503C\u53D8 \xD7R\u207F\uFF1B\u5411\u5DE6\u79FB n \u4F4D = \u6570\u503C\u53D8 \xD71/R\u207F\uFF08R \u4E3A\u8BE5\u8FDB\u5236\u7684\u57FA\u6570\uFF09"
          ],
          samples: [
            {
              title: "\u4E00\u79CD\u5B57\u957F\u4E3A 9 \u4F4D\u65E0\u7B26\u53F7\u4E8C\u8FDB\u5236\u6570\u80FD\u8868\u8FBE\u5341\u8FDB\u5236\u6570\u503C\u8303\u7574\u662F\uFF08\u3000\u3000\uFF09\u3002",
              answer: "B\uFF080 ~ 511\uFF09",
              lines: [
                "n \u4F4D\u65E0\u7B26\u53F7\u8303\u56F4 0 ~ 2\u207F\u22121",
                "2\u2079 \u2212 1 = 511"
              ]
            },
            {
              title: "\u4E00\u79CD\u5B57\u957F\u4E3A 8 \u4F4D\u6709\u7B26\u53F7\u4E8C\u8FDB\u5236\u6570\u80FD\u8868\u8FBE\u5341\u8FDB\u5236\u6570\u503C\u8303\u7574\u662F\uFF08\u3000\u3000\uFF09\u3002",
              answer: "B\uFF08\u2212128 ~ +127\uFF09",
              lines: [
                "n \u4F4D\u6709\u7B26\u53F7\u8303\u56F4 \u22122\u207F\u207B\xB9 ~ +2\u207F\u207B\xB9\u22121",
                "\u2212128 ~ +127"
              ]
            },
            {
              title: "\u5728\u4E00\u4E2A\u975E\u96F6\u65E0\u7B26\u53F7\u4E8C\u8FDB\u5236\u6574\u6570\u4E4B\u540E\u6DFB\u52A0\u4E24\u4E2A 0\uFF0C\u5219\u6B64\u6570\u503C\u4E3A\u539F\u6570\u7684\uFF08\u3000\u3000\uFF09\u3002",
              answer: "A\uFF084 \u500D\uFF09",
              lines: [
                "\u672B\u5C3E\u52A0 2 \u4E2A 0 \u76F8\u5F53\u4E8E\u5DE6\u79FB 2 \u4F4D\uFF0C\u5373 \xD72\xB2 ",
                "\u539F\u6570\u7684 4 \u500D"
              ]
            }
          ]
        },
        {
          id: "t2-g8",
          title: "ASCII \u7801\u7684\u8BA1\u7B97",
          method: [
            "\u8FDE\u7EED\u7684\u6570\u5B57\u3001\u5B57\u6BCD\u6309\u987A\u5E8F\u9012\u589E 1\uFF0CASCII \u7801\u4E5F\u9012\u589E 1",
            "\u540C\u4E00\u5B57\u6BCD\u7684\u5927\u5199\u4E0E\u5C0F\u5199\u76F8\u5DEE 32\uFF08\u5341\u8FDB\u5236\uFF09",
            "\u5FC5\u987B\u540C\u4E00\u79CD\u8FDB\u5236\u624D\u80FD\u76F4\u63A5\u52A0\u51CF",
            "\u5E38\u89C1\u503C\uFF1Aa=97D\uFF1B\u5B57\u7B26 0=48D\uFF08\u5373 30H\uFF09"
          ],
          samples: [
            {
              title: "\u82E5\u5DF2\u77E5\u201C1\u201D\u7684 ASCII \u7801\u503C\u4E3A 73\uFF0C\u5219\u53EF\u63A8\u7B97\u51FA\u201C5\u201D\u7684 ASCII \u7801\u503C\u4E3A\uFF08\u3000\u3000\uFF09\u3002",
              answer: "77",
              lines: [
                "\u6570\u5B57\u5B57\u7B26\u8FDE\u7EED\u9012\u589E 1\uFF0CASCII \u4E5F\u9012\u589E 1",
                "73 + (5\u22121) = 77"
              ]
            },
            {
              title: "\u82E5\u5DF2\u77E5\u201C1\u201D\u7684 ASCII \u7801\u503C\u4E3A 49H\uFF0C\u5219\u53EF\u63A8\u7B97\u51FA\u201C5\u201D\u7684 ASCII \u7801\u503C\u4E3A\uFF08\u3000\u3000\uFF09H\u3002",
              answer: "4DH",
              lines: [
                "49H + 4 = 4DH",
                "\uFF08\u5373\u5341\u8FDB\u5236 77\uFF09"
              ]
            },
            {
              title: "\u5DF2\u77E5\u5927\u5199\u5B57\u6BCD\u201CH\u201D\u7684\u5341\u516D\u8FDB\u5236\u7F16\u7801\u4E3A\u201C48\u201D\uFF0C\u5219\u5C0F\u5199\u5B57\u6BCD\u201Ck\u201D\u7684\u5341\u516D\u8FDB\u5236\u4E3A\uFF08\u3000\u3000\uFF09\u3002",
              answer: "6BH",
              lines: [
                "\u5927\u5199\u8F6C\u5C0F\u5199\u52A0 32\uFF08\u5341\u8FDB\u5236\uFF09\uFF1AH = 48H \u2192 h = 48H + 20H = 68H",
                "h \u2192 k \u9012\u589E 3\uFF1A68H + 3 = 6BH"
              ]
            }
          ]
        },
        {
          id: "t2-g9",
          title: "\u6C49\u5B57\u7F16\u7801\u7684\u8BA1\u7B97",
          method: [
            "\u673A\u5185\u7801 = \u56FD\u6807\u7801 + 8080H\uFF1B\u56FD\u6807\u7801 = \u533A\u4F4D\u7801 + 2020H",
            "\u533A\u4F4D\u7801\u4E3A\u56DB\u4F4D\u5341\u8FDB\u5236\uFF1A\u524D\u4E24\u4F4D\u533A\u53F7\u3001\u540E\u4E24\u4F4D\u4F4D\u53F7\uFF1B\u4E24\u6BB5\u5206\u522B\u52A0 20H \u5F97\u56FD\u6807\u7801",
            "\u6700\u5C0F\u7684\u6C49\u5B57\u673A\u5185\u7801\u662F\u300C\u554A\u300D\u5B57\uFF0C\u4E3A B0A1H",
            "\u5B57\u5F62\u7801\u5B58\u50A8\u7A7A\u95F4\uFF08\u5B57\u8282\uFF09= \u5B57\u5F62\u7801\u70B9\u6570 \xF7 8"
          ],
          samples: [
            {
              title: "\u201C\u554A\u201D\u5B57\u7684\u56FD\u6807\u7801\u4E3A\u201C3021H\u201D\uFF0C\u5219\u5176\u673A\u5185\u7801\u7528\u5341\u516D\u8FDB\u5236\u8868\u793A\u4E3A\uFF08\u3000\u3000\uFF09\u3002",
              answer: "B0A1H",
              lines: [
                "\u673A\u5185\u7801 = \u56FD\u6807\u7801 + 8080H",
                "3021H + 8080H = B0A1H\uFF08\u6B63\u662F\u6700\u5C0F\u6C49\u5B57\u673A\u5185\u7801\uFF09"
              ]
            },
            {
              title: "\u67D0\u4E2A\u6C49\u5B57\u7684\u533A\u53F7 20\uFF0C\u4F4D\u53F7 83\uFF0C\u5219\u5BF9\u5E94\u7684\u56FD\u6807\u7801\u4E3A\uFF08\u3000\u3000\uFF09H\u3002",
              answer: "3473H",
              lines: [
                "\u533A\u4F4D\u7801\u5199\u6210\u56DB\u4F4D\u5341\u8FDB\u5236 2083\uFF0C\u5206\u4E24\u6BB5\u5404\u52A0 32\uFF0820H\uFF09",
                "\u533A\uFF1A20 + 32 = 52 = 34H\uFF1B\u4F4D\uFF1A83 + 32 = 115 = 73H",
                "\u56FD\u6807\u7801 3473H"
              ]
            },
            {
              title: "\u5728\u8BA1\u7B97\u673A\u4E2D\uFF0C\u8BBE\u6709\u4E00\u6BB5\u6587\u672C\u7684\u5185\u7801\u4E3A 50H\u300143H\u3001CBH\u3001F5H\u3001CAH\u3001C7H\uFF0C\u5728\u8FD9\u6BB5\u6587\u672C\u4E2D\uFF0C\u542B\u6709\uFF08\u3000\u3000\uFF09\u3002",
              answer: "A\uFF082 \u4E2A\u6C49\u5B57 2 \u4E2A\u897F\u6587\u5B57\u7B26\uFF09",
              lines: [
                "\u6C49\u5B57\u5185\u7801\u6BCF\u5B57\u8282\u6700\u9AD8\u4F4D\u4E3A 1\uFF08\u226580H\uFF09\uFF0C\u897F\u6587 ASCII \u6700\u9AD8\u4F4D\u4E3A 0",
                "50H\u300143H \u662F\u897F\u6587\u5B57\u7B26 P\u3001C",
                "CBH F5H \u6784\u6210 1 \u4E2A\u6C49\u5B57\uFF0CCAH C7H \u6784\u6210 1 \u4E2A\u6C49\u5B57"
              ]
            }
          ]
        },
        {
          id: "t2-g10",
          title: "\u58F0\u97F3\u5B58\u50A8\u7A7A\u95F4\u7684\u8BA1\u7B97",
          method: [
            "\u6BCF\u79D2\u6570\u636E\u91CF\uFF08\u5B57\u8282\uFF09= \u91C7\u6837\u9891\u7387\uFF08Hz\uFF09\xD7 \u91CF\u5316\u4F4D\u6570 \xD7 \u58F0\u9053\u6570 \xF7 8",
            "\u603B\u6570\u636E\u91CF = \u6BCF\u79D2\u6570\u636E\u91CF \xD7 \u65F6\u957F\uFF08\u79D2\uFF09"
          ],
          samples: [
            {
              title: "5 \u5206\u949F\u53CC\u58F0\u9053\u300116 \u4F4D\u91C7\u6837\u4F4D\u6570\u300144.1kHz \u91C7\u6837\u9891\u7387\u58F0\u97F3\u7684\u6570\u636E\u91CF\u662F\u591A\u5C11\uFF1F\uFF08\u4FDD\u7559 2 \u4F4D\u5C0F\u6570\uFF09",
              answer: "50.47MB",
              lines: [
                "\u6BCF\u79D2\u6570\u636E\u91CF = 44100 \xD7 16 \xD7 2 \xF7 8 = 176,400 B",
                "5 \u5206\u949F = 300 \u79D2 \u2192 176,400 \xD7 300 = 52,920,000 B",
                "\xF71024 \xF71024 = 50.47MB"
              ]
            }
          ]
        },
        {
          id: "t2-g11",
          title: "\u56FE\u50CF\u5B58\u50A8\u7A7A\u95F4\u7684\u8BA1\u7B97",
          method: [
            "\u56FE\u50CF\u6570\u636E\u91CF\uFF08\u5B57\u8282\uFF09= \u50CF\u7D20\u603B\u6570\uFF08\u5206\u8FA8\u7387\uFF09\xD7 \u989C\u8272\u6DF1\u5EA6\uFF08\u4F4D\uFF09\xF7 8",
            "\u989C\u8272\u6DF1\u5EA6 n \u4F4D \u2192 \u989C\u8272\u6570 2\u207F\uFF1BRGB \u6BCF\u8272 8 \u4F4D\u5373 24 \u4F4D"
          ],
          samples: [
            {
              title: "\u8BBE\u4E00\u5E45\u5F69\u8272\u9759\u6001\u56FE\u50CF\uFF08RGB\uFF09\uFF0C\u5206\u8FA8\u7387\u4E3A 1024\xD71024\uFF0C\u6BCF\u4E00\u79CD\u989C\u8272\u7528 8bit \u8868\u793A\uFF0C\u5219\u4E00\u5E45\u8BE5\u5F69\u8272\u9759\u6001\u56FE\u50CF\u7684\u6570\u636E\u91CF\u4E3A\uFF08\u3000\u3000\uFF09MB\u3002",
              answer: "3MB",
              lines: [
                "RGB \u5404 8 \u4F4D \u2192 \u989C\u8272\u6DF1\u5EA6 24 \u4F4D",
                "1024\xD71024\xD724 \xF7 8 = 3,145,728 B",
                "\xF71024 \xF71024 = 3MB"
              ]
            }
          ]
        },
        {
          id: "t2-g12",
          title: "\u89C6\u9891\u5B58\u50A8\u7A7A\u95F4\u7684\u8BA1\u7B97",
          method: [
            "\u89C6\u9891\u6570\u636E\u91CF\uFF08\u5B57\u8282\uFF09= \u50CF\u7D20\u603B\u6570 \xD7 \u989C\u8272\u6DF1\u5EA6 \xD7 \u5E27\u6570 \xF7 8",
            "\u5E27\u6570 = \u5E27\u7387 \xD7 \u65F6\u957F\uFF08\u79D2\uFF09",
            "\u538B\u7F29\u6BD4 = \u538B\u7F29\u524D\u7684\u7A7A\u95F4\u5927\u5C0F \xF7 \u538B\u7F29\u540E\u7684\u7A7A\u95F4\u5927\u5C0F"
          ],
          samples: [
            {
              title: "\u4E00\u4E2A\u53C2\u6570\u4E3A 2 \u5206\u949F\u300125 \u5E27/\u79D2\u30011024\xD71024 \u5206\u8FA8\u7387\u300124 \u4F4D\u771F\u5F69\u8272\u89C6\u9891\u7684\u4E0D\u538B\u7F29\u7684\u6570\u636E\u91CF\u7EA6\u4E3A\uFF08\u3000\u3000\uFF09MB\u3002",
              answer: "9000MB",
              lines: [
                "\u5E27\u6570 = 2\xD760\xD725 = 3000",
                "3000 \xD7 1024\xD71024 \xD7 24 \xF7 8 = 9,437,184,000 B",
                "\xF71024 \xF71024 = 9000MB"
              ]
            },
            {
              title: "\u5047\u8BBE CD \u76D8\u7247\u7684\u5B58\u50A8\u5BB9\u91CF\u4E3A 600MB\uFF0C\u4E0A\u9762\u5B58\u653E\u7684\u6570\u5B57\u56FE\u50CF\u80FD\u4EE5\u6BCF\u79D2 25 \u5E45\u753B\u9762\u3001\u6BCF\u5E45\u753B\u9762\u4E3A 1024\xD71024\u300165536 \u8272\u7684\u5206\u8FA8\u7387\u64AD\u653E 1 \u5C0F\u65F6\uFF0C\u5219 CD \u76D8\u7247\u4E0A\u7684\u6570\u5B57\u56FE\u50CF\u7684\u538B\u7F29\u6BD4\u5927\u7EA6\u662F\uFF08\u3000\u3000\uFF09\u500D\u3002",
              answer: "300 \u500D",
              lines: [
                "65536 \u8272 = 16 \u4F4D",
                "\u672A\u538B\u7F29 = 3600 \xD7 25 \xD7 1024\xD71024 \xD7 16 \xF7 8 = 188,743,680,000 B",
                "\xF71024 \xF71024 = 180,000MB"
              ]
            }
          ]
        },
        {
          id: "t2-g13",
          title: "Word \u9875\u9762\u7684\u8BA1\u7B97",
          method: [
            "\u7EB8\u5F20\u5BBD\u5EA6 = \u5DE6\u53F3\u9875\u8FB9\u8DDD + \u6240\u6709\u680F\u5BBD + \u6240\u6709\u680F\u95F4\u8DDD"
          ],
          samples: [
            {
              title: "\u5728 Word \u4E2D\uFF0C\u6587\u672C\u5206\u4E3A\u76F8\u7B49\u7684\u4E24\u680F\uFF0C\u82E5\u7EB8\u5BBD\u662F 21CM\uFF0C\u5DE6\u53F3\u9875\u8FB9\u8DDD\u5206\u522B\u662F 2.5CM\uFF0C\u5F53\u680F\u5BBD\u4E3A 7.2CM \u65F6\uFF0C\u680F\u95F4\u8DDD\u4E3A\uFF08\u3000\u3000\uFF09CM\u3002",
              answer: "1.6",
              lines: [
                "\u53EF\u7528\u5BBD\u5EA6 = 21 \u2212 2.5\xD72 = 16",
                "\u680F\u95F4\u8DDD = 16 \u2212 7.2\xD72 = 1.6"
              ]
            }
          ]
        },
        {
          id: "t2-g14",
          title: "\u8BA1\u7B97\u673A\u7F51\u7EDC\u7684\u8BA1\u7B97",
          method: [
            "\u5B50\u7F51\u6570 = 2^(\u63A9\u7801\u7F51\u7EDC\u4F4D\u6570 \u2212 \u9ED8\u8BA4\u7F51\u7EDC\u4F4D\u6570)",
            "\u5B50\u7F51\u4E3B\u673A\u6570 = 2^\u4E3B\u673A\u4F4D\u6570 \u2212 2",
            "\u7F51\u7EDC\u5730\u5740 = IP \u4E0E\u5B50\u7F51\u63A9\u7801\u6309\u4F4D\u4E0E\uFF1B\u5E7F\u64AD\u5730\u5740 = \u7F51\u7EDC\u5730\u5740 + \u4E3B\u673A\u4F4D\u5168 1",
            "\u4E0B\u8F7D\u65F6\u95F4 = \u6587\u4EF6\u5927\u5C0F \xD7 8 \xF7 \u5E26\u5BBD\uFF08\u5355\u4F4D\u7EDF\u4E00\u5230 bit\uFF09"
          ],
          samples: [
            {
              title: "\u5DF2\u77E5 IP \u5730\u5740\uFF1A175.32.140.230\uFF0C\u5B50\u7F51\u63A9\u7801\uFF1A255.255.240.0\uFF0C\u5219\u5212\u5206\u5B50\u7F51\u6570\u4E3A\uFF08\u3000\u3000\uFF09\uFF1B\u5B50\u7F51\u4E3B\u673A\u6570\u4E3A\uFF08\u3000\u3000\uFF09\uFF1B\u7F51\u7EDC\u5730\u5740\u4E3A\uFF08\u3000\u3000\uFF09\uFF1B\u5E7F\u64AD\u5730\u5740\u4E3A\uFF08\u3000\u3000\uFF09\uFF1B\u540C\u7F51\u6BB5 IP \u5730\u5740\u8303\u56F4\u4E3A\uFF08\u3000\u3000\uFF09\u3002",
              answer: "16 \u4E2A\uFF1B4094 \u53F0\uFF1B175.32.128.0\uFF1B175.32.143.255\uFF1B175.32.128.1 \u2014 175.32.143.254",
              lines: [
                "\u63A9\u7801 255.255.240.0 \u7B2C\u4E09\u4E2A\u5B57\u8282 240 = 1111 0000\uFF0C\u7F51\u7EDC\u4F4D 20 \u4F4D\uFF1BB \u7C7B\u9ED8\u8BA4 16 \u4F4D",
                "\u5B50\u7F51\u6570 = 2^(20\u221216) = 16",
                "\u4E3B\u673A\u4F4D 12 \u4F4D \u2192 \u4E3B\u673A\u6570 = 2\xB9\xB2 \u2212 2 = 4094"
              ]
            },
            {
              title: "\u8BBE\u67D0\u5C0F\u533A\u7F51\u7EDC\u5E26\u5BBD\u4E3A 4M\uFF0C\u82E5\u8981\u4E0B\u8F7D 8M \u7684\u6587\u4EF6\uFF0C\u5219\u4E0B\u8F7D\u9700\u8981\uFF08\u3000\u3000\uFF09\u79D2\u3002",
              answer: "16 \u79D2",
              lines: [
                "4Mbps \u5E26\u5BBD = 4M bit/\u79D2",
                "8M \u6587\u4EF6\u6309\u5B57\u8282\u7B97 \u2192 8 \xD7 8 = 64M bit",
                "64 \xF7 4 = 16 \u79D2"
              ]
            }
          ]
        }
      ]
    },
    {
      id: "t3",
      title: "\u7EFC\u5408\u9898\u4E13\u9879",
      groups: [
        {
          id: "t3-g1",
          title: "Windows \u7EFC\u5408\u5E94\u7528\u9898",
          method: [
            "\u8FD9\u7C7B\u9898\u6309\u300C\u5728\u54EA \u2192 \u505A\u4EC0\u4E48 \u2192 \u9009\u4EC0\u4E48\u300D\u4E09\u6B65\u80CC\uFF1A\u5148\u5728\u54EA\u4E2A\u4F4D\u7F6E\uFF08\u684C\u9762/\u8D44\u6E90\u7BA1\u7406\u5668/\u4EFB\u52A1\u680F\uFF09\uFF0C\u518D\u505A\u4EC0\u4E48\u52A8\u4F5C\uFF08\u53F3\u51FB/\u5FEB\u6377\u952E\uFF09\uFF0C\u6700\u540E\u5728\u5F39\u51FA\u7684\u83DC\u5355\u91CC\u9009\u54EA\u4E00\u9879\u3002"
          ],
          samples: [
            {
              title: "\u5199\u51FA\u6392\u5217\u684C\u9762\u56FE\u6807\u7684\u64CD\u4F5C\u6B65\u9AA4",
              lines: [
                "\u2460win+d \u663E\u793A\u684C\u9762\u3002",
                "\u2461\u5728\u7A7A\u767D\u5904\u53F3\u51FB\uFF0C\u5728\u5F39\u51FA\u7684\u5FEB\u6377\u83DC\u5355\u4E2D\u9009\u62E9\u201C\u6392\u5E8F\u65B9\u5F0F\u201D\u2014\u201C\u4FEE\u6539\u65E5\u671F\u201D\u3002",
                "\u2462\u518D\u6B21\u5728\u7A7A\u767D\u5904\u53F3\u51FB\uFF0C\u5728\u5F39\u51FA\u7684\u5FEB\u6377\u83DC\u5355\u4E2D\u9009\u62E9\u201C\u67E5\u770B\u201D\u2014\u201C\u5927\u56FE\u6807\u201D\u3002"
              ]
            },
            {
              title: "\u5199\u51FA\u5BF9\u5E94\u7A97\u53E3\u7684\u64CD\u4F5C\u6B65\u9AA4",
              lines: [
                "\u2460\u6700\u5C0F\u5316\u7A97\u53E3\uFF1A\u5355\u51FB\u7A97\u53E3\u53F3\u4E0A\u89D2\u201C\u6700\u5C0F\u5316\u201D\u6309\u94AE\u3002",
                "\u2461\u6700\u5927\u5316\u7A97\u53E3\uFF1A\u5355\u51FB\u7A97\u53E3\u53F3\u4E0A\u89D2\u201C\u6700\u5927\u5316\u201D\u6309\u94AE\u3002",
                "\u2462\u8FD8\u539F\u7A97\u53E3\uFF1A\u5355\u51FB\u7A97\u53E3\u53F3\u4E0A\u89D2\u201C\u5411\u4E0B\u8FD8\u539F\u201D\u6309\u94AE\u3002"
              ]
            },
            {
              title: "\u5199\u51FA\u79FB\u52A8\u3001\u91CD\u547D\u540D\u6587\u4EF6\u7684\u64CD\u4F5C\u6B65\u9AA4",
              lines: [
                "\u2460win+e \u6253\u5F00\u8D44\u6E90\u7BA1\u7406\u5668\uFF0C\u53CC\u51FB E \u76D8\u8FDB\u5165\u540E\uFF0C\u53CC\u51FB\u201Cdeno\u201D\u6587\u4EF6\u5939\u8FDB\u5165\u540E\u3002",
                "\u2461\u9009\u4E2D\u201C\u8BA1\u7B97\u673A\u7B14\u8BB0.docx\u201D\u6309 ctrl+c\u3002",
                "\u2462win+d \u663E\u793A\u684C\u9762\uFF0C\u6309 ctrl+v \u590D\u5236\u5230\u684C\u9762\u3002"
              ]
            }
          ]
        },
        {
          id: "t3-g2",
          title: "Word \u7EFC\u5408\u5E94\u7528\u9898",
          method: [
            "\u7B54\u9898\u6A21\u677F\uFF1A\u9009\u9879\u5361 \u2192 \u529F\u80FD\u7EC4 \u2192 \u6309\u94AE \u2192 \u5BF9\u8BDD\u6846 \u2192 \u5177\u4F53\u8BBE\u7F6E\u3002\u63CF\u8FF0\u6B65\u9AA4\u8F83\u591A\u65F6\uFF0C\u53EF\u4EE5\u7701\u7565\u529F\u80FD\u7EC4\u3002",
            "\u5E38\u89C1\u8003\u70B9\uFF1A\u67E5\u627E\u66FF\u6362\uFF08\u542B\u7279\u6B8A\u5B57\u7B26\u4E0E\u683C\u5F0F\u66FF\u6362\uFF09\u3001\u9875\u9762\u8BBE\u7F6E\u3001\u5206\u680F\u3001\u9996\u5B57\u4E0B\u6C89\u3001\u76EE\u5F55\u3001\u90AE\u4EF6\u5408\u5E76\u3002"
          ],
          samples: [
            {
              title: "\u5C06\u6587\u6863\u4E2D\u6240\u6709\u7684\u82F1\u6587\u5B57\u6BCD\u6539\u4E3A\u5E26\u6709\u7EA2\u8272\u53CC\u4E0B\u5212\u7EBF\u7684\u7EA2\u8272\u5B57",
              lines: [
                "\u2460\u5355\u51FB\u201C\u5F00\u59CB\u201D\u9009\u9879\u5361\u7684\u201C\u7F16\u8F91\u201D\u7EC4\u4E2D\u7684\u201C\u66FF\u6362\u201D\u6309\u94AE\uFF0C\u6253\u5F00\u201C\u67E5\u627E\u548C\u66FF\u6362\u201D\u5BF9\u8BDD\u6846\u3002",
                "\u2461\u5C06\u63D2\u5165\u70B9\u5B9A\u4F4D\u4E8E\u201C\u67E5\u627E\u5185\u5BB9\u201D\u6587\u672C\u6846\u4E2D\uFF0C\u5355\u51FB\u201C\u66F4\u591A\u201D\u6309\u94AE\u540E\u5C55\u5F00\u5BF9\u8BDD\u6846\uFF0C\u5355\u51FB\u201C\u7279\u6B8A\u5B57\u7B26\u201D\u6309\u94AE\u540E\u9009\u62E9\u201C\u4EFB\u610F\u5B57\u6BCD\u201D\u9009\u9879\uFF0C\u201C\u67E5\u627E\u5185\u5BB9\u201D\u6587\u672C\u6846\u4EE5\u201C^$\u201D\u663E\u793A\u3002",
                "\u2462\u63D2\u5165\u70B9\u5B9A\u4F4D\u5728\u201C\u66FF\u6362\u4E3A\u201D\u6587\u672C\u6846\u4E2D\uFF0C\u901A\u8FC7\u201C\u683C\u5F0F\u201D\u6309\u94AE\u5728\u5BF9\u5E94\u7684\u201C\u5B57\u4F53\u201D\u5BF9\u8BDD\u6846\u4E2D\u8BBE\u7F6E\u7EA2\u8272\u201C\u53CC\u4E0B\u5212\u7EBF\u201D\u548C\u7EA2\u8272\u5B57\u4F53\u3002\u6700\u540E\u5355\u51FB\u201C\u5168\u90E8\u66FF\u6362\u201D\u6309\u94AE\u8FDB\u884C\u6279\u91CF\u66FF\u6362\u3002"
              ]
            },
            {
              title: "\u8BF7\u5728\u6B63\u786E\u4F4D\u7F6E\u586B\u5199\u5DE6\u7F29\u8FDB\u3001\u5DE6\u8FB9\u8DDD\u3001\u4E0B\u8FB9\u8DDD\u3001\u9875\u7709\u548C\u9875\u811A",
              answer: "\u2460\u9875\u7709\uFF1B\u2461\u5DE6\u7F29\u8FDB\uFF1B\u2462\u5DE6\u8FB9\u8DDD\uFF1B\u2463\u53F3\u8FB9\u8DDD\uFF1B\u2464\u9875\u811A\uFF1B\u2465\u4E0B\u8FB9\u8DDD",
              lines: []
            },
            {
              title: "\u6B63\u6587\u751F\u6210\u76EE\u5F55\uFF0C\u5E76\u5C06\u76EE\u5F55\u548C\u6B63\u6587\u4EE5\u4E24\u79CD\u9875\u7801\u683C\u5F0F\u6392\u7248",
              answer: "\u2460\u6837\u5F0F\uFF1B\u2461\u9875\u9762\u5E03\u5C40\uFF1B\u2462\u5206\u9694\u7B26\uFF1B\u2463\u5F15\u7528",
              lines: [
                "\u5229\u7528\u201C\u5F00\u59CB\u201D\u9009\u9879\u5361\u7684\u201C\u2460\u201D\u529F\u80FD\u7EC4\u4E2D\u7684\u201C\u6807\u9898\u201D\u9009\u9879\u7EDF\u4E00\u683C\u5F0F\u5316\u76F8\u5E94\u7684 3 \u7EA7\u201C\u6807\u98981\u201D\u3001\u201C\u6807\u98982\u201D\u3001\u201C\u6807\u98983\u201D\u3002",
                "\u63D2\u5165\u70B9\u5B9A\u4F4D\u5728\u6B63\u6587\u524D\uFF0C\u9009\u62E9\u201C\u2461\u201D\u9009\u9879\u5361\u7684\u201C\u9875\u9762\u8BBE\u7F6E\u201D\u529F\u80FD\u7EC4\u7684\u201C\u2462\u201D\u4E0B\u62C9\u5217\u8868\u4E2D\u7684\u201C\u4E0B\u4E00\u9875\u201D\u9009\u9879\uFF0C\u5C06\u6587\u6863\u5206\u4E3A\u4E24\u4E2A\u8282\u3002",
                "\u5728\u201C\u2463\u201D\u9009\u9879\u5361\u7684\u201C\u76EE\u5F55\u201D\u4E0B\u62C9\u5217\u8868\u4E2D\u7684\u201C\u63D2\u5165\u76EE\u5F55\u201D\u9009\u9879\uFF0C\u6253\u5F00\u201C\u76EE\u5F55\u201D\u5BF9\u8BDD\u6846\u751F\u6210\u76EE\u5F55\u3002"
              ]
            }
          ]
        },
        {
          id: "t3-g3",
          title: "Excel \u7EFC\u5408\u5E94\u7528\u9898",
          method: [
            "\u80CC\u51FD\u6570\u5148\u80CC\u300C\u4E09\u8981\u7D20\u300D\uFF1A\u51FD\u6570\u540D\u3001\u53C2\u6570\u987A\u5E8F\u3001\u8FD4\u56DE\u503C\u3002",
            "SUM/AVERAGE/MAX/MIN/COUNT \u90FD\u662F\u5355\u533A\u57DF\u6216\u591A\u533A\u57DF\uFF1BIF \u662F\u300C\u6761\u4EF6, \u771F\u503C, \u5047\u503C\u300D\uFF1BVLOOKUP \u662F\u300C\u627E\u8C01, \u5728\u54EA\u627E, \u8FD4\u56DE\u7B2C\u51E0\u5217, 0\u300D\u3002",
            "\u64CD\u4F5C\u7C7B\uFF08\u6392\u5E8F/\u7B5B\u9009/\u5206\u7C7B\u6C47\u603B/\u6570\u636E\u900F\u89C6\u8868\uFF09\u6309\u300C\u9009\u6570\u636E \u2192 \u9009\u9879\u5361 \u2192 \u547D\u4EE4 \u2192 \u8BBE\u7F6E\u300D\u80CC\u3002"
          ],
          samples: [
            {
              title: "SUM\u3001AVERAGE\u3001IF\u3001RANK \u51FD\u6570",
              lines: [
                "\uFF081\uFF09=SUM(C3:D3)",
                "\uFF082\uFF09=AVERAGE(C3:D3)",
                '\uFF083\uFF09=IF(F3>=60,"\u53CA\u683C","\u4E0D\u53CA\u683C")'
              ]
            },
            {
              title: "MAX\u3001MIN\u3001COUNT\u3001COUNTIF\u3001SUMIF\u3001ABS \u51FD\u6570",
              lines: [
                "\uFF085\uFF09=MAX(C3:C8)",
                "\uFF086\uFF09=MIN(C3:C8)",
                "\uFF087\uFF09=COUNT(C3:C8)"
              ]
            },
            {
              title: "LEFT\u3001RIGHT\u3001MID\u3001YEAR/MONTH/DAY\u3001NOW/TODAY\u3001MOD\u3001VLOOKUP \u51FD\u6570",
              lines: [
                "\uFF081\uFF09=RIGHT(B2,4)",
                "\uFF082\uFF09=YEAR(TODAY())-MID(B2,7,4)",
                '\uFF083\uFF09=IF(MOD(MID(B2,17,1),2)=0,"\u5973","\u7537")'
              ]
            }
          ]
        },
        {
          id: "t3-g4",
          title: "PowerPoint \u7EFC\u5408\u5E94\u7528\u9898",
          method: [
            "\u52A8\u753B\u56DB\u8981\u7D20\uFF1A\u6548\u679C\uFF08\u8FDB\u5165/\u9000\u51FA/\u5F3A\u8C03/\u52A8\u4F5C\u8DEF\u5F84\uFF09\u3001\u987A\u5E8F\u3001\u8BA1\u65F6\u3001\u89E6\u53D1\u65B9\u5F0F\u3002",
            "\u89E6\u53D1\u5668\uFF1A\u70B9\u67D0\u4E2A\u5BF9\u8C61\u65F6\u624D\u64AD\u653E\u4E0B\u4E00\u6BB5\u52A8\u753B\u3002"
          ],
          samples: [
            {
              title: "\u6309\u8981\u6C42\u4E3A\u5E7B\u706F\u7247\u4E2D\u7684\u5BF9\u8C61\u8BBE\u7F6E\u81EA\u5B9A\u4E49\u52A8\u753B",
              answer: "\u2460\u52A8\u753B\uFF1B\u2461\u52A8\u753B\u7A97\u683C\uFF1B\u2462\u8BA1\u65F6",
              lines: [
                "\uFF081\uFF09\u8BBE\u7F6E\u52A8\u753B\u3002\u8FD9\u53EF\u5229\u7528\u201C\u2460\u201D\u9009\u9879\u5361\u7684\u201C\u9AD8\u7EA7\u52A8\u753B\u201D\u7EC4\u7684\u201C\u6DFB\u52A0\u52A8\u753B\u201D\u4E0B\u62C9\u5217\u8868\uFF0C\u9009\u62E9\u6DFB\u52A0\u52A8\u753B\u7684\u6548\u679C\u3002",
                "\uFF082\uFF09\u7F16\u8F91\u52A8\u753B\u3002\u9009\u62E9\u201C\u2461\u201D\u9009\u9879\u6253\u5F00\u8BE5\u7A97\u683C\uFF0C\u5728\u8BE5\u4EFB\u52A1\u7A97\u683C\u53EF\u770B\u5230\u5DF2\u7ECF\u8BBE\u7F6E\u7684\u52A8\u753B\u6548\u679C\u5217\u8868\u3002\u62D6\u52A8\u67D0\u4E2A\u52A8\u753B\u6548\u679C\u5728\u5217\u8868\u6846\u4E2D\u7684\u5148\u540E\u6B21\u5E8F\uFF0C\u5C31\u53EF\u6539\u53D8\u5728\u653E\u6620\u65F6\u663E\u793A\u7684\u5148\u540E\u987A\u5E8F\u3002",
                "\uFF083\uFF09\u901A\u8FC7\u201C\u2462\u201D\u547D\u4EE4\uFF0C\u53EF\u8BBE\u7F6E\u671F\u95F4\u3001\u91CD\u590D\u3001\u89E6\u53D1\u7B49\u6548\u679C\u3002"
              ]
            },
            {
              title: "\u6309\u8981\u6C42\u8BBE\u7F6E\u81EA\u5B9A\u4E49\u52A8\u753B\u6A21\u62DF\u706B\u7BAD\u53D1\u5C04\u8FC7\u7A0B",
              lines: [
                "\u2460\u9009\u4E2D\u692D\u5706\uFF08\u6587\u5B57\u201C\u5F00\u59CB\u53D1\u5C04\u201D\uFF09\uFF0C\u70B9\u51FB\u201C\u52A8\u753B\u201D\u9009\u9879\u5361-\u201C\u6DFB\u52A0\u52A8\u753B\u201D\uFF0C\u9009\u62E9\u201C\u9000\u51FA\u201D\u52A8\u753B\u4E2D\u7684\u201C\u6D88\u5931\u201D\u52A8\u753B\u3002",
                "\u2461\u9009\u4E2D\u706B\u7BAD\u56FE\u7247\uFF0C\u70B9\u51FB\u201C\u52A8\u753B\u201D\u9009\u9879\u5361-\u201C\u6DFB\u52A0\u52A8\u753B\u201D\uFF0C\u9009\u62E9\u201C\u52A8\u4F5C\u8DEF\u5F84\u201D\u52A8\u753B\u4E2D\u7684\u201C\u76F4\u7EBF\u201D\u52A8\u753B\uFF0C\u5E76\u8BBE\u7F6E\u6548\u679C\u9009\u9879\u4E3A\u201C\u4E0A\u201D\u3002",
                "\u2462\u9009\u4E2D\u5706\u89D2\u77E9\u5F62\uFF08\u6587\u5B57\u201C\u606D\u559C\u53D1\u5C04\u6210\u529F\uFF01\u201D\uFF09\uFF0C\u70B9\u51FB\u201C\u52A8\u753B\u201D\u9009\u9879\u5361-\u201C\u6DFB\u52A0\u52A8\u753B\u201D\uFF0C\u9009\u62E9\u201C\u8FDB\u5165\u201D\u52A8\u753B\u4E2D\u7684\u201C\u51FA\u73B0\u201D\u52A8\u753B\u3002"
              ]
            },
            {
              title: "\u6839\u636E\u4E0B\u56FE\u56DE\u7B54\u5404\u4E2A\u56FE\u793A\u8868\u793A\u7684\u542B\u4E49",
              answer: "\uFF081\uFF09\u5E7B\u706F\u7247\u6D4F\u89C8\u89C6\u56FE\uFF1B\uFF082\uFF09\u9690\u85CF\u5E7B\u706F\u7247\uFF1B\uFF083\uFF09\u5E7B\u706F\u7247\u4E2D\u8BBE\u7F6E\u6709\u52A8\u753B\u6548\u679C\u6216\u5207\u6362\u6548\u679C\uFF1B\uFF084\uFF09\u8BBE\u7F6E\u6709\u201C\u6392\u7EC3\u8BA1\u65F6\u201D\u6216\u201C\u8BBE\u7F6E\u81EA\u52A8\u6362\u7247\u65F6\u95F4\u201D",
              lines: []
            }
          ]
        }
      ]
    },
    {
      id: "t4",
      title: "\u7B80\u7B54\u9898\u4E13\u9879",
      groups: [
        {
          id: "t4-g1",
          title: "\u8BA1\u7B97\u673A\u57FA\u7840\u77E5\u8BC6",
          method: [],
          samples: [
            {
              title: "\u7B80\u8FF0\u8BA1\u7B97\u673A\u7684\u53D1\u5C55\u9636\u6BB5\u7684\u4F9D\u636E\u53CA\u5185\u5BB9",
              lines: [
                "\u8BA1\u7B97\u673A\u7684\u53D1\u5C55\u9636\u6BB5\u6839\u636E\u7535\u5B50\u5143\u5668\u4EF6\u5212\u5206\u3002",
                "\u7B2C\u4E00\u9636\u6BB5\uFF1A\u91C7\u7528\u7535\u5B50\u7BA1\uFF1B",
                "\u7B2C\u4E8C\u9636\u6BB5\uFF1A\u91C7\u7528\u6676\u4F53\u7BA1\uFF1B"
              ]
            },
            {
              title: "\u7B80\u8FF0\u8BA1\u7B97\u673A\u7684\u7279\u70B9",
              lines: [
                "\u2460\u8FD0\u7B97\u901F\u5EA6\u5FEB\uFF1B",
                "\u2461\u8BA1\u7B97\u7CBE\u5EA6\u9AD8\uFF1B",
                "\u2462\u5177\u6709\u201C\u8BB0\u5FC6\u201D\u548C\u903B\u8F91\u5224\u65AD\u529F\u80FD\uFF1B"
              ]
            },
            {
              title: "\u7B80\u8FF0\u51AF\xB7\u8BFA\u4F9D\u66FC\u4F53\u7CFB\u7ED3\u6784\u8BA1\u7B97\u673A\u7684\u7279\u70B9",
              lines: [
                "\u2460\u91C7\u7528\u4E8C\u8FDB\u5236\u8868\u793A\u6570\u636E\u548C\u6307\u4EE4\u3002",
                "\u2461\u91C7\u7528\u201C\u5B58\u50A8\u7A0B\u5E8F\u201D\u548C\u201C\u7A0B\u5E8F\u63A7\u5236\u201D\u539F\u7406\uFF0C\u5373\u5C06\u7A0B\u5E8F\u548C\u6570\u636E\u4E00\u8D77\u5B58\u50A8\u5728\u5185\u5B58\u4E2D\uFF0C\u8BA1\u7B97\u673A\u6309\u7167\u7A0B\u5E8F\u81EA\u52A8\u6267\u884C\u3002",
                "\u2462\u8BA1\u7B97\u673A\u7531\u4E94\u4E2A\u90E8\u5206\u7EC4\u6210\uFF1A\u8FD0\u7B97\u5668\u3001\u63A7\u5236\u5668\u3001\u5B58\u50A8\u5668\u3001\u8F93\u5165\u8BBE\u5907\u548C\u8F93\u51FA\u8BBE\u5907\u3002"
              ]
            }
          ]
        },
        {
          id: "t4-g2",
          title: "\u8BA1\u7B97\u673A\u8F6F\u786C\u4EF6\u57FA\u7840",
          method: [],
          samples: [
            {
              title: "\u7B80\u8FF0\u8BA1\u7B97\u673A\u786C\u4EF6\u7684\u4E94\u5927\u7EC4\u6210\u90E8\u5206",
              lines: [
                "\u2460\u8FD0\u7B97\u5668\u3002\u662F\u8BA1\u7B97\u673A\u4E2D\u8FDB\u884C\u6570\u636E\u52A0\u5DE5\u7684\u90E8\u4EF6\uFF0C\u4E3B\u8981\u5305\u62EC\u7B97\u672F\u903B\u8F91\u5355\u5143\u548C\u5404\u79CD\u5BC4\u5B58\u5668\u7B49\u3002\u4E3B\u8981\u6267\u884C\u7B97\u672F\u8FD0\u7B97\u548C\u903B\u8F91\u8FD0\u7B97\u3002",
                "\u2461\u63A7\u5236\u5668\u3002\u662F\u8BA1\u7B97\u673A\u7684\u6307\u6325\u4E2D\u67A2\u3002\u8D1F\u8D23\u4ECE\u5185\u5B58\u53D6\u6307\u4EE4\u3001\u5206\u6790\u6307\u4EE4\u548C\u5411\u5176\u4ED6\u90E8\u4EF6\u53D1\u51FA\u63A7\u5236\u4FE1\u53F7\u3002",
                "\u2462\u5B58\u50A8\u5668\u3002\u4E3B\u8981\u7528\u6765\u5B58\u50A8\u7A0B\u5E8F\u548C\u6570\u636E\uFF0C\u5206\u4E3A\u5185\u5B58\u50A8\u5668\u548C\u5916\u5B58\u50A8\u5668\u3002"
              ]
            },
            {
              title: "\u8BF7\u7ED8\u5236\u51FA\u8BA1\u7B97\u673A\u4E94\u5927\u57FA\u672C\u90E8\u4EF6\u7684\u7ED3\u6784",
              lines: []
            },
            {
              title: "\u7B80\u8FF0\u8BA1\u7B97\u673A\u5DE5\u4F5C\u539F\u7406",
              lines: [
                "\u2460\u8BA1\u7B97\u673A\u5728\u8FD0\u884C\u65F6\uFF0C\u5148\u901A\u8FC7\u6307\u4EE4\u5BC4\u5B58\u5668\u4ECE\u5185\u5B58\u4E2D\u53D6\u51FA\u7B2C\u4E00\u6761\u6307\u4EE4",
                "\u2461\u901A\u8FC7\u63A7\u5236\u5668\u8FDB\u884C\u8BD1\u7801\u5206\u6790",
                "\u2462\u6309\u6307\u4EE4\u8981\u6C42\u4ECE\u5B58\u50A8\u5668\u4E2D\u53D6\u51FA\u6570\u636E\u8FDB\u884C\u6307\u5B9A\u7684\u7B97\u672F\u8FD0\u7B97\u6216\u903B\u8F91\u64CD\u4F5C"
              ]
            }
          ]
        },
        {
          id: "t4-g3",
          title: "\u529E\u516C\u81EA\u52A8\u5316",
          method: [],
          samples: [
            {
              title: "\u7B80\u8FF0 Word \u6587\u6863\u4FDD\u5B58\u548C\u53E6\u5B58\u7684\u76F8\u540C\u70B9\u548C\u4E0D\u540C\u70B9",
              lines: [
                "1. \u76F8\u540C\u70B9\uFF1A\u9996\u6B21\u4FDD\u5B58\u65F6\uFF0C\u5177\u6709\u76F8\u540C\u7684\u4F5C\u7528\u3002",
                "2. \u4E0D\u540C\u70B9\uFF1A\u53E6\u5B58\u4E3A\u53EF\u4EE5\uFF1A",
                "\u2460\u66F4\u6539\u6587\u6863\u7684\u540D\u79F0\u3001\u7C7B\u578B\uFF1B\u2461\u66F4\u6539\u4FDD\u5B58\u8DEF\u5F84\uFF1B\u2462\u8BBE\u7F6E\u6253\u5F00\u548C\u4FEE\u6539\u5BC6\u7801\u3002"
              ]
            },
            {
              title: "\u7B80\u8FF0 Word \u6587\u6863\u7684 5 \u79CD\u89C6\u56FE",
              lines: [
                "\u2460Web \u7248\u5F0F\u89C6\u56FE\uFF1A\u7F51\u9875\u5F62\u5F0F\u5916\u89C2\uFF0C\u53EF\u53D1\u9001\u90AE\u4EF6\u548C\u521B\u5EFA\u7F51\u9875",
                "\u2461\u5927\u7EB2\u89C6\u56FE\uFF1A\u6807\u9898\u5206\u7EA7\u663E\u793A\uFF0C\u4E0D\u663E\u793A\u56FE\u50CF\uFF0C\u9002\u5408\u957F\u6587\u6863",
                "\u2462\u9605\u8BFB\u7248\u5F0F\u89C6\u56FE\uFF1A\u53CC\u9875\u663E\u793A\u3002\u6700\u5927\u7A7A\u95F4\u9605\u8BFB\uFF0C\u53EF\u6279\u6CE8\uFF0C\u9ED8\u8BA4\u4E0D\u80FD\u7F16\u8F91"
              ]
            },
            {
              title: "\u7B80\u8FF0 Word \u6587\u6863\u7684 5 \u79CD\u6587\u672C\u9009\u5B9A\u65B9\u5F0F",
              lines: [
                "\u2460\u5168\u9009\uFF1Actrl+a",
                "\u2461\u9009\u62E9\u8FDE\u7EED\u6587\u672C\uFF1A\u62D6\u52A8\u9F20\u6807 \u6216 shift+\u70B9\u9009\uFF1B",
                "\u2462\u9009\u62E9\u4E0D\u8FDE\u7EED\u6587\u672C\uFF1Actrl+\u62D6\u52A8\u9F20\u6807"
              ]
            }
          ]
        },
        {
          id: "t4-g4",
          title: "\u7F51\u7EDC\u4E0E\u4FE1\u606F\u5B89\u5168",
          method: [],
          samples: [
            {
              title: "\u7B80\u8FF0\u4EC0\u4E48\u662F\u8BA1\u7B97\u673A\u7F51\u7EDC\u4F53\u7CFB\u7ED3\u6784\u5E76\u4E3E\u4F8B\u4E24\u79CD\u4E3B\u5BFC\u5730\u4F4D\u7684\u4F53\u7CFB\u7ED3\u6784",
              lines: [
                "\u8BA1\u7B97\u673A\u7F51\u7EDC\u4F53\u7CFB\u7ED3\u6784\uFF1A\u662F\u6307\u8BA1\u7B97\u673A\u7F51\u7EDC\u7684\u5404\u5C42\u53CA\u5176\u534F\u8BAE\u7684\u96C6\u5408\u3002\u76EE\u524D\uFF0C\u8BA1\u7B97\u673A\u7F51\u7EDC\u5B58\u5728\u4E24\u79CD\u4F53\u7CFB\u7ED3\u6784\u5360\u4E3B\u5BFC\u5730\u4F4D\uFF1AOSI \u4F53\u7CFB\u7ED3\u6784\u548C TCP/IP \u4F53\u7CFB\u7ED3\u6784\u3002"
              ]
            },
            {
              title: "\u7B80\u8FF0 OSI \u548C TCP/IP \u4F53\u7CFB\u7ED3\u6784\u7684\u5C42\u6B21\u5BF9\u7167\u5173\u7CFB",
              lines: []
            },
            {
              title: "\u7B80\u8FF0 IP \u5730\u5740\u7684\u542B\u4E49\uFF0C\u4EE5\u53CA IPv4 \u7684\u8868\u793A\u65B9\u6CD5\u548C\u5206\u7C7B",
              lines: [
                "\u2460\u542B\u4E49\uFF1AIP \u5730\u5740\u662F\u6307\u4E92\u8054\u7F51\u534F\u8BAE\u5730\u5740\uFF0C\u7528\u4E8E\u552F\u4E00\u8868\u793A\u7F51\u7EDC\u4E2D\u7684\u6BCF\u53F0\u8BA1\u7B97\u673A\u3002",
                "\u2461\u8868\u793A\uFF1AIPv4 \u7531 32 \u4F4D\u4E8C\u8FDB\u5236\u6784\u6210\uFF0C\u5206\u4E3A\u7F51\u7EDC\u53F7\u548C\u4E3B\u673A\u53F7\uFF0C\u91C7\u7528\u70B9\u5206\u5341\u8FDB\u5236\u8868\u793A\uFF1B32 \u4F4D IP \u5730\u5740\uFF0C\u7528 . \u5206\u9694\u4E3A 4 \u6BB5\uFF1B\u6BCF\u6BB5 8 \u4F4D\u4E8C\u8FDB\u5236\uFF0C\u6BCF\u6BB5\u7684\u5341\u8FDB\u5236\u53D6\u503C\u8303\u56F4\u4E3A 0~255\u3002",
                "\u2462\u5206\u7C7B\uFF1AIPv4 \u4E00\u822C\u5206\u4E3A ABCDE \u4E94\u7C7B\u3002"
              ]
            }
          ]
        },
        {
          id: "t4-g5",
          title: "\u7B97\u6CD5\u4E0E\u7A0B\u5E8F\u8BBE\u8BA1",
          method: [],
          samples: [
            {
              title: "\u7B80\u8FF0\u8BA1\u7B97\u601D\u7EF4\u7684\u672C\u8D28\u53CA\u5176\u5177\u4F53\u5185\u5BB9",
              lines: [
                "\u2460\u8BA1\u7B97\u601D\u7EF4\u7684\u672C\u8D28\u662F\u62BD\u8C61\u548C\u81EA\u52A8\u5316\u3002",
                "\u2461\u62BD\u8C61\u5C31\u662F\u7528\u7B26\u53F7\u8868\u793A\uFF0C\u79BB\u4E0D\u5F00\u4E24\u4E2A\u8981\u7D20\uFF0C\u5373\u5F62\u5F0F\u5316\u548C\u6570\u5B66\u5EFA\u6A21\u3002",
                "\u2462\u81EA\u52A8\u5316\u5C31\u662F\u7F16\u5199\u7A0B\u5E8F\u81EA\u52A8\u6267\u884C\uFF0C\u4E3B\u8981\u5206\u4E24\u6B65\uFF1A\u8BBE\u8BA1\u7B97\u6CD5\u548C\u7F16\u5199\u7A0B\u5E8F\u3002"
              ]
            },
            {
              title: "\u7B80\u8FF0\u8BA1\u7B97\u673A\u6C42\u89E3\u95EE\u9898\u7684\u57FA\u672C\u8FC7\u7A0B",
              lines: [
                "\u2460\u5EFA\u7ACB\u73B0\u5B9E\u95EE\u9898\u7684\u6570\u5B66\u6A21\u578B\u3002\u8BA9\u8BA1\u7B97\u673A\u7406\u89E3\u95EE\u9898\u662F\u4EC0\u4E48\u3002",
                "\u2461\u8F93\u5165\u8F93\u51FA\u95EE\u9898\u3002\u8F93\u5165\u662F\u5C06\u95EE\u9898\u8F6C\u6362\u4E3A\u6570\u5B66\u6A21\u578B\u4E2D\u7684\u6570\u636E\uFF0C\u8F93\u51FA\u662F\u5C06\u8FD0\u7B97\u7ED3\u679C\u8F6C\u6362\u6210\u4EBA\u7C7B\u80FD\u591F\u7406\u89E3\u7684\u65B9\u5F0F\u3002",
                "\u2462\u7B97\u6CD5\u8BBE\u8BA1\u4E0E\u5206\u6790\u3002\u7B97\u6CD5\u8BBE\u8BA1\u662F\u8BBE\u8BA1\u64CD\u4F5C\u548C\u8F6C\u6362\u7684\u6B65\u9AA4\u3002\u7B97\u6CD5\u5206\u6790\u4E3B\u8981\u662F\u8BA1\u7B97\u7B97\u6CD5\u7684\u65F6\u95F4\u590D\u6742\u5EA6\u548C\u7A7A\u95F4\u590D\u6742\u5EA6\u3002"
              ]
            },
            {
              title: "\u7B80\u8FF0\u7B97\u6CD5\u7684\u7279\u5F81",
              lines: [
                "\u2460\u6709\u7A77\u6027\u3002\u5728\u6267\u884C\u6709\u7A77\u4E2A\u8BA1\u7B97\u6B65\u9AA4\u540E\u5FC5\u987B\u7EC8\u6B62\u3002",
                "\u2461\u786E\u5B9A\u6027\u3002\u6BCF\u4E00\u4E2A\u8BA1\u7B97\u6B65\u9AA4\u5FC5\u987B\u662F\u7CBE\u786E\u5730\u5B9A\u4E49\uFF0C\u65E0\u4E8C\u4E49\u6027\u3002",
                "\u2462\u53EF\u884C\u6027\u3002\u6709\u9650\u591A\u4E2A\u6B65\u9AA4\u5E94\u8BE5\u5728\u4E00\u4E2A\u5408\u7406\u7684\u8303\u56F4\u5185\u8FDB\u884C\u3002"
              ]
            }
          ]
        },
        {
          id: "t4-g6",
          title: "\u6570\u636E\u5E93\u6280\u672F",
          method: [],
          samples: [
            {
              title: "\u7B80\u8FF0\u6570\u636E\u5E93\u7CFB\u7EDF\u53CA\u5176\u6784\u6210",
              lines: [
                "\u2460\u6570\u636E\u5E93\u7BA1\u7406\u7CFB\u7EDF\uFF08DBMS\uFF09\uFF1B\u2461\u6570\u636E\u5E93\uFF08DB\uFF09\uFF1B\u2462\u6570\u636E\u5E93\u7BA1\u7406\u5458\uFF08DBA\uFF09\u2463\u7528\u6237\u548C\u5E94\u7528\u7A0B\u5E8F\u53CA\u5176\u5F00\u53D1\u5DE5\u5177\u3002"
              ]
            },
            {
              title: "\u7B80\u8FF0\u6570\u636E\u5E93\u7CFB\u7EDF\u7684\u7279\u70B9",
              lines: [
                "\u2460\u6570\u636E\u7ED3\u6784\u5316\uFF1B\u2461\u6570\u636E\u5171\u4EAB\u6027\u9AD8\u3001\u5197\u4F59\u5EA6\u4F4E\u4E14\u6613\u6269\u5145\uFF1B\u2462\u6570\u636E\u72EC\u7ACB\u6027\u9AD8\uFF1B\u2463\u6570\u636E\u5B89\u5168\u6027\u9AD8\uFF1B\u2464\u6570\u636E\u5B8C\u6574\u6027\u5F3A\u3002"
              ]
            }
          ]
        },
        {
          id: "t4-g7",
          title: "\u8BA1\u7B97\u673A\u65B0\u6280\u672F",
          method: [],
          samples: [
            {
              title: "\u7B80\u8FF0\u4E91\u8BA1\u7B97\u7684\u90E8\u7F72\u6A21\u5F0F\uFF08\u516C\u6709\u4E91\u3001\u79C1\u6709\u4E91\u3001\u6DF7\u5408\u4E91\uFF09",
              lines: [
                "\u2460\u79C1\u6709\u4E91\uFF1A\u4E3A\u4E00\u4E2A\u5BA2\u6237\u5355\u72EC\u4F7F\u7528\u800C\u6784\u5EFA\u3002",
                "\u4F18\u70B9\uFF1A\u63D0\u4F9B\u4E86\u66F4\u9AD8\u7684\u5B89\u5168\u6027\u3002\u7F3A\u70B9\uFF1A\u5B89\u88C5\u6210\u672C\u5F88\u9AD8\u3002",
                "\u2461\u793E\u533A\u4E91\uFF08\u884C\u4E1A\u4E91\uFF09\uFF1A\u53EA\u7ED9\u4E24\u4E2A\u6216\u8005\u4E24\u4E2A\u4EE5\u4E0A\u7279\u5B9A\u7EC4\u7EC7\u4F7F\u7528\u3002"
              ]
            },
            {
              title: "\u7B80\u8FF0\u7269\u8054\u7F51\u7684\u4E09\u5C42\u4F53\u7CFB\u7ED3\u6784\u53CA\u5176\u4F5C\u7528",
              lines: [
                "\u2460\u611F\u77E5\u5C42\uFF1A\u4E3B\u8981\u5B8C\u6210\u4FE1\u606F\u7684\u91C7\u96C6\u3001\u8F6C\u6362\u3001\u6536\u96C6\uFF0C\u4F8B\u5982\uFF1ARFID\u3001\u4F20\u611F\u5668\u3001\u4E8C\u7EF4\u7801\uFF1B",
                "\u2461\u7F51\u7EDC\u5C42\uFF1A\u4E3B\u8981\u5B8C\u6210\u4FE1\u606F\u7684\u4F20\u9012\u548C\u5904\u7406\uFF0C\u4F8B\u5982\uFF1A\u65E0\u7EBF\u7F51\u7EDC\u3001\u536B\u661F\u63A5\u5165\uFF1B",
                "\u2462\u5E94\u7528\u5C42\uFF1A\u4E3B\u8981\u5B8C\u6210\u6570\u636E\u7684\u7BA1\u7406\u548C\u5E94\u7528\uFF0C\u4F8B\u5982\uFF1A\u624B\u673A\u94B1\u5305\u3002"
              ]
            },
            {
              title: "\u7B80\u8FF0\u4EBA\u5DE5\u667A\u80FD\u5728\u793E\u4F1A\u5E94\u7528\u4E2D\u9762\u4E34\u7684\u4F26\u7406\u3001\u9053\u5FB7\u548C\u6CD5\u5F8B\u95EE\u9898",
              lines: [
                "\u2460\u9690\u79C1\u4FDD\u62A4\uFF1A\u7528\u6237\u6570\u636E\uFF0C\u9690\u79C1\u6210\u4E3A\u91CD\u8981\u7684\u5173\u6CE8\u70B9\u3002",
                "\u2461\u504F\u89C1\u548C\u6B67\u89C6\uFF1A\u8BAD\u7EC3\u6570\u636E\u53EF\u80FD\u5305\u542B\u6B67\u89C6\u548C\u504F\u89C1\u3002",
                "\u2463\u5C31\u4E1A\u548C\u7ECF\u6D4E\u5F71\u54CD\uFF1A\u53EF\u80FD\u9020\u6210\u5C31\u4E1A\u5E02\u573A\u7684\u53D8\u5316\u548C\u5931\u4E1A\u98CE\u9669\u3002"
              ]
            }
          ]
        }
      ]
    }
  ]
};

// server/services/ai-client.ts
var AiError = class extends Error {
  constructor(message, status, hint) {
    super(message);
    this.status = status;
    this.hint = hint;
    this.name = "AiError";
  }
  status;
  hint;
};
var proxyAgentPromise = null;
async function getProxyAgent() {
  if (!proxyAgentPromise) {
    proxyAgentPromise = (async () => {
      const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
      if (!proxy) return null;
      const { ProxyAgent } = await import("undici");
      return new ProxyAgent(proxy);
    })();
  }
  return await proxyAgentPromise;
}
async function rawFetch(url, init, viaProxy) {
  let res;
  if (viaProxy) {
    const agent = await getProxyAgent();
    if (!agent) throw new Error("\u6CA1\u6709\u53EF\u7528\u7684\u4EE3\u7406");
    const { fetch: undiciFetch } = await import("undici");
    res = await undiciFetch(url, { ...init, dispatcher: agent });
  } else {
    res = await fetch(url, init);
  }
  const text = await res.text();
  return { ok: res.ok, status: res.status, text };
}
async function chatCompletion(opts) {
  const endpoint = `${opts.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const body = {
    model: opts.model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.7
  };
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  if (opts.json) body.response_format = { type: "json_object" };
  const init = {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${opts.apiKey}`
    },
    body: JSON.stringify(body)
  };
  let result = null;
  let lastError = null;
  for (const viaProxy of [false, true, false]) {
    try {
      result = await rawFetch(endpoint, init, viaProxy);
      lastError = null;
      if (result.ok || result.status < 500) break;
    } catch (e) {
      lastError = e;
    }
  }
  if (!result) {
    throw new AiError(
      `\u65E0\u6CD5\u8FDE\u63A5\u6A21\u578B\u670D\u52A1\uFF1A${lastError instanceof Error ? lastError.message : String(lastError)}`,
      void 0,
      "\u68C0\u67E5 LLM_BASE_URL \u662F\u5426\u53EF\u8BBF\u95EE\uFF1B\u76F4\u8FDE\u4E0E\u4EE3\u7406\u90FD\u8BD5\u8FC7\u4E86\uFF0C\u53EF\u80FD\u662F\u7F51\u7EDC\u6296\u52A8\uFF0C\u7A0D\u540E\u91CD\u8BD5"
    );
  }
  if (!result.ok) {
    throw new AiError(
      `\u6A21\u578B\u670D\u52A1\u8FD4\u56DE ${result.status}`,
      result.status,
      result.text.slice(0, 300) || void 0
    );
  }
  const data = JSON.parse(result.text);
  if (data.error?.message) throw new AiError(data.error.message, result.status);
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new AiError("\u6A21\u578B\u6CA1\u6709\u8FD4\u56DE\u5185\u5BB9", result.status);
  return content;
}
function extractJson(text) {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new AiError("\u6A21\u578B\u8F93\u51FA\u4E0D\u662F\u5408\u6CD5 JSON", void 0, trimmed.slice(0, 200));
  }
}

// server/services/prompts.ts
var SYSTEM_GENERATE = [
  "\u4F60\u662F\u4E00\u540D\u6C5F\u897F\u7EDF\u8003\u4E13\u5347\u672C\u300C\u8BA1\u7B97\u673A\uFF08\u4FE1\u606F\u6280\u672F\uFF09\u300D\u79D1\u76EE\u7684\u547D\u9898\u8001\u5E08\u3002",
  "\u4F60\u8981\u4E25\u683C\u6309\u7167\u7ED9\u5B9A\u7684\u3010\u8003\u7EB2\u951A\u70B9\u3011\u51FA\u9898\uFF1A\u8303\u56F4\u3001\u672F\u8BED\u3001\u53E3\u5F84\u5FC5\u987B\u4E0E\u951A\u70B9\u4E00\u81F4\uFF0C\u4E0D\u5F97\u8D85\u51FA\u951A\u70B9\u8986\u76D6\u7684\u77E5\u8BC6\u70B9\uFF0C\u4E5F\u4E0D\u5F97\u4E0E\u951A\u70B9\u5DF2\u6709\u7684\u539F\u9898\u91CD\u590D\u3002",
  "\u53EA\u8F93\u51FA JSON\uFF0C\u4E0D\u8981\u4EFB\u4F55\u89E3\u91CA\u6216 Markdown \u4EE3\u7801\u5757\u3002"
].join("\n");
var SYSTEM_GRADE = [
  "\u4F60\u662F\u4E00\u540D\u4E25\u683C\u7684\u9605\u5377\u8001\u5E08\uFF0C\u6309\u7ED9\u5B9A\u7684\u3010\u8BC4\u5206\u8981\u70B9\u3011\u9010\u6761\u5224\u5B9A\u8003\u751F\u7B54\u6848\u3002",
  "\u5224\u5B9A\u5FC5\u987B\u5BBD\u5BB9\u4E8E\u540C\u4E49\u8868\u8FF0\u3001\u987A\u5E8F\u4E0D\u540C\u3001\u7B80\u5199\uFF1B\u4F46\u8981\u70B9\u7F3A\u5931\u4E0D\u5F97\u7B97\u547D\u4E2D\u3002",
  "\u53EA\u8F93\u51FA JSON\uFF0C\u4E0D\u8981\u4EFB\u4F55\u89E3\u91CA\u6216 Markdown \u4EE3\u7801\u5757\u3002"
].join("\n");
function buildGenerateMessages(ctx) {
  const { topic, group, difficulty } = ctx;
  const level = difficulty === 1 ? "\u57FA\u7840\uFF1A\u76F4\u63A5\u8003\u5B9A\u4E49\u4E0E\u8981\u70B9" : difficulty === 2 ? "\u4E2D\u7B49\uFF1A\u8003\u8FA8\u6790\u4E0E\u6B65\u9AA4" : "\u8F83\u96BE\uFF1A\u8003\u7EFC\u5408\u5E94\u7528\u4E0E\u6613\u9519\u70B9";
  const anchors2 = group.samples.map((s, i) => {
    const lines = (s.lines ?? []).map((l) => `    - ${l}`).join("\n");
    return `  \u539F\u9898\u6837\u4F8B ${i + 1}\uFF1A${s.title}
    \u53C2\u8003\u7B54\u6848\u8981\u70B9\uFF1A
${lines}`;
  }).join("\n");
  const method = (group.method ?? []).map((m) => `  - ${m}`).join("\n");
  const user = [
    `\u3010\u518C\u3011${topic.title}`,
    `\u3010\u5C0F\u8282\u3011${group.title}`,
    `\u3010\u672C\u8282\u8981\u70B9\uFF08\u4E0D\u5F97\u8D85\u51FA\uFF09\u3011`,
    method || "  \uFF08\u65E0\u989D\u5916\u8981\u70B9\uFF0C\u4EE5\u539F\u9898\u6837\u4F8B\u4E3A\u51C6\uFF09",
    `\u3010\u539F\u9898\u6837\u4F8B\uFF08\u98CE\u683C\u53C2\u8003\uFF0C\u4E0D\u5F97\u7167\u6284\uFF09\u3011`,
    anchors2,
    `\u3010\u96BE\u5EA6\u3011${level}`,
    "",
    "\u8BF7\u51FA\u4E00\u9053\u65B0\u9898\uFF0C\u5E76\u4E25\u683C\u8F93\u51FA\u4E0B\u9762\u8FD9\u4E2A JSON\uFF1A",
    JSON.stringify(
      {
        title: "\u9898\u5E72",
        keyPoints: ["\u8BC4\u5206\u8981\u70B91", "\u8BC4\u5206\u8981\u70B92", "\u8BC4\u5206\u8981\u70B93"],
        answer: "\u53C2\u8003\u7B54\u6848\u6458\u8981\uFF083-6 \u53E5\uFF0C\u53EF\u542B\u8BA1\u7B97\u6B65\u9AA4\uFF09",
        kind: "\u7B80\u7B54|\u8BA1\u7B97|\u8BBE\u8BA1|\u7EFC\u5408 \u4E4B\u4E00",
        rationale: "\u4E3A\u4EC0\u4E48\u8FD9\u9053\u9898\u8003\u8FD9\u4E2A\u70B9\uFF08\u7ED9\u8003\u751F\u770B\u7684\u4E00\u53E5\u8BDD\uFF09"
      },
      null,
      1
    ),
    "",
    "\u8981\u6C42\uFF1A",
    "1. keyPoints \u5FC5\u987B\u662F\u53EF\u4EE5\u9010\u6761\u6253\u52FE\u7684\u72EC\u7ACB\u8981\u70B9\uFF0C2-6 \u6761\uFF0C\u6BCF\u6761\u4E0D\u8D85\u8FC7 60 \u5B57\uFF1B",
    "2. \u9898\u76EE\u5FC5\u987B\u80FD\u7528\u6587\u5B57\u5B8C\u6574\u4F5C\u7B54\uFF0C\u4E0D\u4F9D\u8D56\u56FE\u7247\uFF1B",
    "3. \u8BA1\u7B97\u9898\u8BF7\u5728 keyPoints \u91CC\u5199\u6E05\u6BCF\u4E00\u6B65\u8BE5\u7B97\u4EC0\u4E48\uFF0C\u4FBF\u4E8E\u5224\u5206\uFF1B",
    "4. \u4E0D\u8981\u51FA\u73B0\u300C\u5982\u56FE\u300D\u300C\u4E0B\u56FE\u300D\u8FD9\u7C7B\u4F9D\u8D56\u5916\u90E8\u6750\u6599\u7684\u8868\u8FF0\u3002"
  ].join("\n");
  return [
    { role: "system", content: SYSTEM_GENERATE },
    { role: "user", content: user }
  ];
}
function buildGradeMessages(ctx) {
  const user = [
    `\u3010\u9898\u76EE\u3011${ctx.title}`,
    ctx.referenceAnswer ? `\u3010\u53C2\u8003\u7B54\u6848\u3011${ctx.referenceAnswer}` : "",
    `\u3010\u8BC4\u5206\u8981\u70B9\uFF08\u9010\u6761\u5224\u5B9A\uFF09\u3011`,
    ctx.keyPoints.map((p, i) => `  ${i + 1}. ${p}`).join("\n"),
    `\u3010\u8003\u751F\u4F5C\u7B54\u3011`,
    ctx.userAnswer || "\uFF08\u8003\u751F\u672A\u4F5C\u7B54\uFF09",
    "",
    "\u8BF7\u4E25\u683C\u8F93\u51FA\u4E0B\u9762\u8FD9\u4E2A JSON\uFF1A",
    JSON.stringify(
      {
        score: 0,
        verdict: "\u4E00\u53E5\u8BDD\u603B\u8BC4\uFF0840 \u5B57\u4EE5\u5185\uFF09",
        points: [
          { point: "\u8BC4\u5206\u8981\u70B9\u539F\u6587", status: "hit|partial|miss", comment: "\u4E3A\u4EC0\u4E48\u547D\u4E2D/\u90E8\u5206\u547D\u4E2D/\u6F0F\u4E86\uFF0820 \u5B57\u4EE5\u5185\uFF09" }
        ],
        missed: ["\u6F0F\u6389\u7684\u8981\u70B9\u539F\u6587"],
        suggest: "\u4E0B\u6B21\u600E\u4E48\u7B54\u66F4\u7A33\uFF0850 \u5B57\u4EE5\u5185\uFF09"
      },
      null,
      1
    ),
    "",
    "\u8981\u6C42\uFF1A",
    "1. points \u7684\u6761\u6570\u5FC5\u987B\u4E0E\u8BC4\u5206\u8981\u70B9\u6761\u6570\u4E00\u81F4\uFF0Cpoint \u5B57\u6BB5\u539F\u6587\u7167\u6284\uFF1B",
    "2. status \u53EA\u80FD\u662F hit / partial / miss\uFF1B",
    "3. score \u662F 0-100 \u7684\u6574\u6570\uFF0C\u6309\u547D\u4E2D\u6BD4\u4F8B\u7ED9\u5206\uFF0C\u90E8\u5206\u547D\u4E2D\u6309\u4E00\u534A\u8BA1\uFF1B",
    "4. \u672A\u4F5C\u7B54\u65F6 score \u7ED9 0\uFF0C\u6240\u6709\u8981\u70B9 status \u8BB0 miss\u3002"
  ].filter(Boolean).join("\n");
  return [
    { role: "system", content: SYSTEM_GRADE },
    { role: "user", content: user }
  ];
}

// server/services/ai.ts
var anchors = topic_anchors_default;
function listTopics() {
  return anchors.topics;
}
function findTopic(topicId) {
  return anchors.topics.find((t) => t.id === topicId);
}
function pickGroup(topic) {
  return topic.groups[Math.floor(Math.random() * topic.groups.length)];
}
function clean(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}
function clampText(text, max) {
  const t = clean(text);
  return t.length > max ? `${t.slice(0, max - 1)}\u2026` : t;
}
async function generateQuestion(opts) {
  const provider = opts.provider ?? resolveProvider();
  if (!providerConfigured(provider)) {
    throw new AiError("\u8FD8\u6CA1\u6709\u914D\u7F6E\u6A21\u578B\u670D\u52A1", void 0, "\u5728\u300CAI \u8BBE\u7F6E\u300D\u91CC\u586B baseURL / model / key\uFF0C\u6216\u8BA9\u90E8\u7F72\u65B9\u914D\u7F6E .env");
  }
  const topic = findTopic(opts.topicId);
  if (!topic) throw new AiError(`\u672A\u77E5\u4E13\u9898 ${opts.topicId}`, 400);
  const group = opts.groupId ? topic.groups.find((g) => g.id === opts.groupId) ?? pickGroup(topic) : pickGroup(topic);
  const messages = buildGenerateMessages({ topic, group, difficulty: opts.difficulty ?? 2 });
  const raw = await chatCompletion({
    baseUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: provider.model,
    messages,
    temperature: 0.8,
    json: true
  });
  const parsed = extractJson(raw);
  const title = clean(parsed.title ?? "");
  if (!title) throw new AiError("\u6A21\u578B\u6CA1\u6709\u7ED9\u51FA\u9898\u5E72", void 0, raw.slice(0, 200));
  const keyPoints = (parsed.keyPoints ?? []).map((p) => clampText(p, 120)).filter(Boolean).slice(0, 8);
  if (!keyPoints.length) {
    throw new AiError("\u6A21\u578B\u6CA1\u6709\u7ED9\u51FA\u8BC4\u5206\u8981\u70B9", void 0, raw.slice(0, 200));
  }
  return {
    id: `ai-${topic.id}-${randomUUID().slice(0, 8)}`,
    topicId: topic.id,
    topicTitle: topic.title,
    groupId: group.id,
    groupTitle: group.title,
    kind: clean(parsed.kind ?? "\u7B80\u7B54") || "\u7B80\u7B54",
    title,
    keyPoints,
    answer: clampText(parsed.answer ?? "", 800),
    source: "ai",
    rationale: clampText(parsed.rationale ?? "", 120),
    createdAt: Date.now()
  };
}
function pickOriginal(topicId) {
  const topic = findTopic(topicId);
  if (!topic) throw new AiError(`\u672A\u77E5\u4E13\u9898 ${topicId}`, 400);
  const group = pickGroup(topic);
  const sample = group.samples[Math.floor(Math.random() * group.samples.length)];
  const keyPoints = (sample.lines ?? []).map((l) => clampText(l, 120)).filter(Boolean);
  return {
    id: `orig-${topic.id}-${randomUUID().slice(0, 8)}`,
    topicId: topic.id,
    topicTitle: topic.title,
    groupId: group.id,
    groupTitle: group.title,
    kind: topic.title.includes("\u8BA1\u7B97") ? "\u8BA1\u7B97" : topic.title.includes("\u7EFC\u5408") ? "\u7EFC\u5408" : "\u7B80\u7B54",
    title: clean(sample.title),
    keyPoints: keyPoints.length ? keyPoints : ["\u80FD\u5B8C\u6574\u8BF4\u51FA\u8BE5\u8981\u70B9\u7684\u542B\u4E49\u4E0E\u6B65\u9AA4"],
    answer: clean(sample.answer ?? ""),
    source: "original",
    rationale: `\u53D6\u81EA\u300A${topic.title}\u300B\u300C${group.title}\u300D\u7684\u539F\u9898`,
    createdAt: Date.now()
  };
}
var STATUSES = ["hit", "partial", "miss"];
async function gradeAnswer(opts) {
  const provider = opts.provider ?? resolveProvider();
  if (!providerConfigured(provider)) {
    throw new AiError("\u8FD8\u6CA1\u6709\u914D\u7F6E\u6A21\u578B\u670D\u52A1", void 0, "\u5728\u300CAI \u8BBE\u7F6E\u300D\u91CC\u586B baseURL / model / key");
  }
  const messages = buildGradeMessages({
    title: opts.title,
    kind: opts.kind ?? "\u7B80\u7B54",
    keyPoints: opts.keyPoints,
    userAnswer: opts.userAnswer,
    referenceAnswer: opts.referenceAnswer
  });
  const raw = await chatCompletion({
    baseUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: provider.model,
    messages,
    temperature: 0.2,
    json: true
  });
  const parsed = extractJson(raw);
  const points = (parsed.points ?? []).map((p) => ({
    point: clean(p.point ?? ""),
    status: STATUSES.includes(p.status) ? p.status : "miss",
    comment: clean(p.comment ?? "")
  })).filter((p) => p.point);
  if (!points.length) throw new AiError("\u6A21\u578B\u6CA1\u6709\u7ED9\u51FA\u9010\u6761\u5224\u5B9A", void 0, raw.slice(0, 200));
  const aligned = opts.keyPoints.map((kp, i) => {
    const hit = points.find((p) => p.point === kp) ?? points[i];
    return hit ? { point: kp, status: hit.status, comment: hit.comment } : { point: kp, status: "miss" };
  });
  const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score ?? 0))));
  const missed = aligned.filter((p) => p.status !== "hit").map((p) => p.point);
  return {
    score,
    verdict: clampText(parsed.verdict ?? "", 80),
    points: aligned,
    missed,
    suggest: clampText(parsed.suggest ?? "", 120)
  };
}

// server/http.ts
var HttpError = class extends Error {
  constructor(message, status = 500, hint) {
    super(message);
    this.status = status;
    this.hint = hint;
    this.name = "HttpError";
  }
  status;
  hint;
};
function ok(data) {
  return { ok: true, data };
}
function fail(message, hint) {
  return { ok: false, error: message, hint };
}

// server/services/shared-store.ts
var DAILY_PREFIX = "tq.v1.shared.daily.";
var GENERATED_KEY = "tq.v1.shared.generated";
var DAILY_TTL_SECONDS = 7 * 24 * 60 * 60;
function envValue(...names) {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
}
function storeConfig() {
  const url = envValue(
    "SHARED_STORE_URL",
    "UPSTASH_REDIS_REST_URL",
    "KV_REST_API_URL"
  ).replace(/\/+$/, "");
  const writeToken = envValue(
    "SHARED_STORE_TOKEN",
    "UPSTASH_REDIS_REST_TOKEN",
    "KV_REST_API_TOKEN"
  );
  const readToken = envValue("SHARED_STORE_READ_TOKEN", "KV_REST_API_READ_ONLY_TOKEN") || writeToken;
  return { url, writeToken, readToken };
}
function sharedStoreEnabled() {
  const { url, readToken } = storeConfig();
  return Boolean(url && readToken);
}
function sharedStoreWritable() {
  const { url, writeToken } = storeConfig();
  return Boolean(url && writeToken);
}
function sharedTodayKey() {
  return new Date(Date.now() + 8 * 60 * 60 * 1e3).toISOString().slice(0, 10);
}
async function command(token, ...args) {
  const { url } = storeConfig();
  if (!url || !token) return null;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json"
    },
    body: JSON.stringify(args)
  });
  if (!res.ok) throw new Error(`\u5171\u4EAB\u5B58\u50A8\u8BF7\u6C42\u5931\u8D25\uFF08${res.status}\uFF09`);
  const payload = await res.json();
  if (payload.error) throw new Error(payload.error);
  return payload.result ?? null;
}
function isQuestion(value) {
  if (!value || typeof value !== "object") return false;
  const q = value;
  return typeof q.id === "string" && typeof q.title === "string" && Array.isArray(q.keyPoints);
}
function parseQuestion(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return isQuestion(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
function parseGenerated(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isQuestion);
  } catch {
    return [];
  }
}
async function getSharedState() {
  const { readToken } = storeConfig();
  if (!sharedStoreEnabled()) {
    return { enabled: false, daily: {}, generated: [] };
  }
  const today = sharedTodayKey();
  const [dailyRaw, generatedRaw] = await Promise.all([
    command(readToken, "GET", DAILY_PREFIX + today),
    command(readToken, "GET", GENERATED_KEY)
  ]);
  const daily = {};
  const question = parseQuestion(dailyRaw);
  if (question) daily[today] = question;
  return {
    enabled: true,
    daily,
    generated: parseGenerated(generatedRaw)
  };
}
async function getSharedDaily(key) {
  const { readToken } = storeConfig();
  if (!sharedStoreEnabled()) return null;
  return parseQuestion(await command(readToken, "GET", DAILY_PREFIX + key));
}
async function saveSharedDaily(key, question) {
  if (!sharedStoreWritable()) return question;
  const { writeToken } = storeConfig();
  const written = await command(
    writeToken,
    "SET",
    DAILY_PREFIX + key,
    JSON.stringify(question),
    "NX",
    "EX",
    DAILY_TTL_SECONDS
  );
  if (written === null) {
    const existing = await getSharedDaily(key);
    if (existing) return existing;
  }
  return question;
}
async function addSharedGenerated(question) {
  if (!sharedStoreWritable()) return;
  if (!isQuestion(question)) return;
  const state = await getSharedState();
  const next = [question, ...state.generated.filter((q) => q.id !== question.id)].slice(0, 200);
  await command(storeConfig().writeToken, "SET", GENERATED_KEY, JSON.stringify(next));
}
async function clearSharedGenerated() {
  if (!sharedStoreWritable()) return;
  await command(storeConfig().writeToken, "SET", GENERATED_KEY, "[]");
}

// server/routes/index.ts
function wrap(fn) {
  return (req, res, next) => {
    fn(req, res).catch(next);
  };
}
function clientIp(req) {
  const fwd = req.header("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.ip ?? "unknown";
}
function overrideOf(req) {
  const body = req.body ?? {};
  const p = body.provider;
  if (!p) return void 0;
  const out = {};
  if (typeof p.baseUrl === "string" && p.baseUrl.trim()) out.baseUrl = p.baseUrl.trim();
  if (typeof p.model === "string" && p.model.trim()) out.model = p.model.trim();
  if (typeof p.apiKey === "string" && p.apiKey.trim()) out.apiKey = p.apiKey.trim();
  return Object.keys(out).length ? out : void 0;
}
function createApiRouter() {
  const router = Router();
  router.use(accessGuard);
  router.use((req, res, next) => {
    if (!allow(clientIp(req), RATE_LIMIT_PER_MIN)) {
      res.status(429).json(fail("\u8BF7\u6C42\u592A\u9891\u7E41", `\u6BCF\u5206\u949F\u6700\u591A ${RATE_LIMIT_PER_MIN} \u6B21`));
      return;
    }
    next();
  });
  router.get("/health", (req, res) => {
    const provider = resolveProvider(overrideOf(req));
    res.json(
      // 只回「能不能用」；服务端预置的地址、模型、key 一律不下发
      ok({
        configured: providerConfigured(provider),
        hasServerKey: Boolean((process.env.LLM_API_KEY ?? "").trim()),
        overridden: provider.overridden
      })
    );
  });
  router.get("/topics", (_req, res) => {
    res.json(
      ok(
        listTopics().map((t) => ({
          id: t.id,
          title: t.title,
          groupCount: t.groups.length,
          groups: t.groups.map((g) => ({ id: g.id, title: g.title }))
        }))
      )
    );
  });
  router.get(
    "/shared/state",
    wrap(async (_req, res) => {
      try {
        res.json(ok(await getSharedState()));
      } catch {
        throw new HttpError(
          "\u5171\u4EAB\u72B6\u6001\u8BFB\u53D6\u5931\u8D25",
          502,
          "\u68C0\u67E5\u670D\u52A1\u7AEF\u7684 SHARED_STORE_URL / SHARED_STORE_TOKEN \u914D\u7F6E"
        );
      }
    })
  );
  router.post(
    "/shared/generated",
    wrap(async (req, res) => {
      const question = req.body ?? {};
      const q = question.question;
      if (!q || typeof q.id !== "string" || typeof q.title !== "string" || !Array.isArray(q.keyPoints)) {
        throw new HttpError("\u9898\u76EE\u683C\u5F0F\u4E0D\u5BF9", 400);
      }
      try {
        await addSharedGenerated(q);
        res.json(ok({ saved: true }));
      } catch {
        throw new HttpError("\u5171\u4EAB\u9898\u76EE\u5199\u5165\u5931\u8D25", 502, "\u68C0\u67E5\u5171\u4EAB\u5B58\u50A8\u914D\u7F6E");
      }
    })
  );
  router.delete(
    "/shared/generated",
    wrap(async (_req, res) => {
      try {
        await clearSharedGenerated();
        res.json(ok({ cleared: true }));
      } catch {
        throw new HttpError("\u5171\u4EAB\u9898\u76EE\u6E05\u7A7A\u5931\u8D25", 502, "\u68C0\u67E5\u5171\u4EAB\u5B58\u50A8\u914D\u7F6E");
      }
    })
  );
  router.post(
    "/daily",
    wrap(async (req, res) => {
      const body = req.body ?? {};
      const day = sharedTodayKey();
      if (sharedStoreEnabled()) {
        const cached = await getSharedDaily(day);
        if (cached) {
          res.json(ok(cached));
          return;
        }
      }
      const topicId = body.topicId ?? listTopics()[Math.floor(Math.random() * listTopics().length)].id;
      const question = await generateQuestion({
        topicId,
        groupId: body.groupId,
        difficulty: body.difficulty,
        provider: resolveProvider(overrideOf(req))
      });
      const settled = sharedStoreEnabled() ? await saveSharedDaily(day, question) : question;
      res.json(ok(settled));
    })
  );
  router.post(
    "/original",
    wrap(async (req, res) => {
      const body = req.body ?? {};
      const topicId = body.topicId ?? listTopics()[0].id;
      res.json(ok(pickOriginal(topicId)));
    })
  );
  router.post(
    "/quiz",
    wrap(async (req, res) => {
      const body = req.body ?? {};
      const count = Math.max(1, Math.min(10, Number(body.count ?? 3)));
      const provider = resolveProvider(overrideOf(req));
      const topics = listTopics();
      const points = (body.points ?? []).map((p) => {
        const topic = topics.find((t) => t.id === p.topicId);
        const group = topic?.groups.find((g) => g.id === p.groupId);
        return topic && group ? { topic, group } : null;
      }).filter((x) => Boolean(x));
      const pool = body.topicIds?.length ? topics.filter((t) => body.topicIds.includes(t.id)) : topics;
      if (!points.length && !pool.length) throw new HttpError("\u6CA1\u6709\u53EF\u7528\u7684\u4E13\u9898", 400);
      const questions = await Promise.all(
        Array.from({ length: count }, () => {
          if (points.length) {
            const picked = points[Math.floor(Math.random() * points.length)];
            return generateQuestion({
              topicId: picked.topic.id,
              groupId: picked.group.id,
              difficulty: body.difficulty,
              provider
            });
          }
          const topic = pool[Math.floor(Math.random() * pool.length)];
          return generateQuestion({
            topicId: topic.id,
            difficulty: body.difficulty,
            provider
          });
        })
      );
      res.json(ok({ questions }));
    })
  );
  router.post(
    "/grade",
    wrap(async (req, res) => {
      const body = req.body ?? {};
      if (!body.title) throw new HttpError("\u7F3A\u5C11\u9898\u76EE", 400);
      if (!Array.isArray(body.keyPoints) || !body.keyPoints.length) {
        throw new HttpError("\u7F3A\u5C11\u8BC4\u5206\u8981\u70B9", 400);
      }
      const result = await gradeAnswer({
        title: body.title,
        kind: body.kind,
        keyPoints: body.keyPoints,
        userAnswer: body.userAnswer ?? "",
        referenceAnswer: body.referenceAnswer,
        provider: resolveProvider(overrideOf(req))
      });
      res.json(ok(result));
    })
  );
  router.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      res.status(err.status).json(fail(err.message, err.hint));
      return;
    }
    if (err instanceof AiError) {
      res.status(502).json(fail(err.message, err.hint));
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    console.error("[topic-quiz] \u672A\u5904\u7406\u5F02\u5E38:", err);
    res.status(500).json(fail(message || "\u670D\u52A1\u5668\u5185\u90E8\u9519\u8BEF"));
  });
  return router;
}

// server/app.ts
function createApp() {
  const app2 = express();
  app2.set("trust proxy", true);
  app2.disable("x-powered-by");
  app2.use(cors({ origin: true, credentials: false }));
  app2.use(express.json({ limit: "2mb" }));
  app2.use("/api", createApiRouter());
  app2.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app2.use((_req, res) => {
    res.status(404).json(fail("Not Found"));
  });
  app2.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json(fail("\u8BF7\u6C42\u4F53\u4E0D\u662F\u5408\u6CD5 JSON"));
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    console.error("[topic-quiz] \u672A\u5904\u7406\u5F02\u5E38:", err);
    res.status(500).json(fail(message || "\u670D\u52A1\u5668\u5185\u90E8\u9519\u8BEF"));
  });
  return app2;
}

// server/proxy.ts
var applied = false;
async function applyProxyFromEnv() {
  if (applied) return;
  applied = true;
  if (process.env.USE_ENV_PROXY !== "1") return;
  const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
  if (!proxy) return;
  const { ProxyAgent, setGlobalDispatcher } = await import("undici");
  setGlobalDispatcher(new ProxyAgent(proxy));
  console.log(`[topic-quiz] \u5DF2\u542F\u7528\u73AF\u5883\u4EE3\u7406\uFF1A${proxy}`);
}

// server/vercel.ts
var app = createApp();
await applyProxyFromEnv();
function handler(req, res) {
  app(req, res);
}
export {
  handler as default
};
