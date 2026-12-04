# data/

`foods.csv` holds 150 common Indian dishes, **estimated** from standard home-style recipes. None are label values, so every row has `verified=false` (UI label "Estimated", no check mark).

## How it is built
1. `recipes/*.json`: for each dish, ingredient grams (oil/ghee included), servings and typical cooked weight. Every ingredient is a USDA FoodData Central SR Legacy item referenced by `fdc_id`, so each number can be traced.
2. `npx tsx scripts/build-dishes.ts` computes per-100 g values with `recipeNutrition` (src/lib/recipe), portions (`serving`, plus `katori:150` for curries/dals, `roti`, `piece`, `ml`, `tbsp` where it fits) and diet tags (intersection of the ingredients' tags, T-30 rules), writes `foods.csv` and validates it (non-draft).
3. `npx tsx scripts/import-foods.ts` re-validates and generates `supabase/seed.sql`.

`source` for every row: `Estimated: standard recipe from USDA ingredients`.

## Known proxies (not in SR Legacy)
Urad dal: black turtle beans. Paneer / chenna: whole-milk mozzarella. Poha: raw white rice. Vermicelli: dry pasta. Garam masala: curry powder. Curry leaves are left out; spinach replaces methi leaves. Values are estimates; users can override them.

## Licences
USDA FoodData Central: public domain. Recipes: written for this project.

## The 150 dishes
1. Roti (chapati)
2. Phulka
3. Plain paratha
4. Aloo paratha
5. Gobi paratha
6. Paneer paratha
7. Palak paratha
8. Besan chilla
9. Bajra roti
10. Jowar roti
11. Makki di roti
12. Puri
13. Bhatura
14. Naan
15. Thepla
16. Missi roti
17. Poha
18. Upma
19. Idli
20. Plain dosa
21. Masala dosa
22. Rava dosa
23. Uttapam
24. Medu vada
25. Pesarattu
26. Vegetable sandwich
27. Bread omelette
28. Oats upma
29. Vegetable dalia
30. Moong dal chilla
31. Seviyan upma
32. Dhokla
33. Khaman
34. Idiyappam
35. Appam
36. Puttu
37. Dal tadka
38. Dal fry
39. Moong dal
40. Masoor dal
41. Chana dal
42. Dal makhani
43. Rajma masala
44. Chole masala
45. Lobia curry
46. Sambar
47. Rasam
48. Palak dal
49. Panchmel dal
50. Punjabi kadhi pakora
51. Matki usal
52. Masala chai
53. Sweet lassi
54. Chaas (salted buttermilk)
55. Mango lassi
56. Haldi doodh
57. Cucumber raita
58. Coconut chutney
59. Tomato chutney
60. Filter coffee
61. Butter chicken
62. Chicken curry
63. Chicken tikka masala
64. Tandoori chicken
65. Chicken biryani
66. Mutton curry
67. Mutton rogan josh
68. Keema matar
69. Egg curry
70. Egg bhurji
71. Masala omelette
72. Fish curry
73. Fish fry
74. Prawn masala
75. Chicken korma
76. Kadai chicken
77. Chicken 65
78. Mutton biryani
79. Egg biryani
80. Steamed white rice
81. Jeera rice
82. Vegetable pulao
83. Vegetable biryani
84. Moong dal khichdi
85. Curd rice
86. Lemon rice
87. Tamarind rice
88. Tomato rice
89. Coconut rice
90. Matar pulao
91. Ven pongal
92. Brown rice (cooked)
93. Sabudana khichdi
94. Aloo gobi
95. Aloo matar
96. Bhindi masala
97. Baingan bharta
98. Palak paneer
99. Paneer butter masala
100. Matar paneer
101. Kadai paneer
102. Shahi paneer
103. Paneer bhurji
104. Mixed vegetable sabzi
105. Jeera aloo
106. Dum aloo
107. Lauki sabzi
108. Karela sabzi
109. Patta gobhi sabzi
110. Sarson ka saag
111. Mushroom masala
112. Aloo palak
113. Aloo baingan
114. Baingan masala
115. Kaddu sabzi
116. Matar mushroom
117. Malai kofta
118. Vegetable korma
119. Navratan korma
120. Chilli paneer
121. Samosa
122. Onion pakora
123. Vada pav
124. Pav bhaji (bhaji only, without pav)
125. Bhel puri
126. Aloo tikki
127. Dahi vada
128. Kachori
129. Paneer tikka
130. Hara bhara kabab
131. Sprouts salad
132. Chana chaat
133. Fruit chaat
134. Mathri
135. Gulab jamun
136. Rice kheer
137. Gajar halwa
138. Suji halwa
139. Rasgulla
140. Jalebi
141. Besan laddu
142. Milk barfi
143. Rasmalai
144. Kulfi
145. Rice payasam
146. Mysore pak
147. Shrikhand
148. Peda
149. Coconut ladoo
150. Aamras

## T-16b: 201 more dishes
Same pipeline and rules as T-16 (recipes in `data/recipes/*.json`, new `shakes.json`; values only from `build-dishes.ts`; `verified=false`, source `Estimated: standard recipe from USDA ingredients`). Total is now 351 dishes. Dropped: Black coffee (energy check fails: USDA gives 1 kcal, Atwater 0, which is rounding noise, not a real error). Skipped as duplicates of the first 150: Besan cheela (= Besan chilla), Moong dal cheela (= Moong dal chilla), Anda bhurji (= Egg bhurji), Masala omelette, Bread omelette, Haldi doodh, Thepla, Dhokla, Appam, Puttu, Pesarattu, Sarson ka saag, Mutton rogan josh, Vegetable sandwich.

### Additional proxies (T-16b)
Whey: USDA "Beverages, Whey protein powder isolate" (scoop size varies by brand). Sattu: chickpea flour (besan). Ragi (finger millet) and bajra: USDA millet. Kokum: tamarind. Raw banana: green plantain. Methi leaves: spinach. Chana dal: whole chickpeas. Matki: moong beans. Jaggery: brown sugar. Cracked wheat (dalia): hard red winter wheat. Mirchi bajji chilli: green sweet pepper. Pav: white bread. Keep in mind these are home-style estimates; quantities vary by household.

### Energy warnings (T-16b)
Mint chutney: kcal 30 vs Atwater 38 (over 20 %), because USDA herb and spice rows do not follow Atwater exactly at this low energy density. (Sprouts salad, 27 vs 33, is from T-16.)

### The T-16b dishes
151. Mooli paratha
152. Pyaaz paratha
153. Mixed vegetable paratha
154. Sattu paratha
155. Kulcha
156. Amritsari kulcha
157. Ragi roti
158. Akki roti
159. Puran poli
160. Kerala parotta
161. Baati
162. Luchi
163. Thalipeeth
164. Paneer stuffed besan cheela
165. Oats cheela
166. Vegetable besan cheela
167. Rava cheela
168. Ragi dosa
169. Oats dosa
170. Oats idli
171. Rava idli
172. Adai
173. Neer dosa
174. Set dosa
175. Besan toast
176. Paneer sandwich
177. Bread upma
178. Peanut butter toast
179. Butter toast
180. French toast (Indian style)
181. Aloo sandwich
182. Masala toast
183. Boiled egg
184. Egg white omelette
185. Egg paratha
186. Egg roll
187. Egg sandwich
188. Egg masala (dry)
189. Kerala egg roast
190. Egg korma
191. Boiled egg chaat
192. Scrambled eggs with butter
193. Oats porridge with milk
194. Overnight oats with banana
195. Sweet dalia
196. Kala chana curry
197. Sukha kala chana
198. Urad dal tadka
199. Sabut moong dal
200. Dal dhokli
201. Gujarati dal
202. Gujarati kadhi
203. Parippu curry
204. Tomato pappu
205. Kootu
206. Mor kuzhambu
207. White beans curry
208. Pindi chana
209. Chana ghugni
210. Cholar dal
211. Sattu drink (salted)
212. Sattu drink (sweet)
213. Nimbu pani with sugar
214. Nimbu pani without sugar
215. Jaljeera
216. Coconut water
217. Aam panna
218. Kokum sharbat
219. Masala chaas
220. Sweet chaas
221. Chaas (from curd)
222. Sambharam
223. Namkeen lassi
224. Orange juice
225. Pomegranate juice
226. Pineapple juice
227. Watermelon juice
228. Adrak chai
229. Elaichi chai
230. Masala chai without sugar
231. Black tea
232. Coffee with milk and sugar
233. Kadha
234. Lemon honey water
235. Kesar doodh
236. Whole milk (glass)
237. Ragi malt (sweet)
238. Macher jhol
239. Kosha mangsho
240. Chingri malai curry
241. Kerala fish curry
242. Kerala chicken stew
243. Chicken fried rice
244. Chettinad chicken
245. Andhra chicken fry
246. Laal maas
247. Mutton keema
248. Haleem
249. Pork vindaloo
250. Jadoh
251. Prawn balchao
252. Goan fish curry
253. Fish tikka
254. Amritsari fish
255. Chicken liver masala
256. Chicken tikka
257. Chicken momos
258. Chilli chicken
259. Chicken thukpa
260. Egg fried rice
261. Vegetable fried rice
262. Egg pulao
263. Bisi bele bath
264. Vangi bath
265. Bajra khichdi
266. Vegetable khichdi
267. Tehri
268. Kashmiri pulao
269. Ragi mudde
270. Kappa with coconut
271. Aloo posto
272. Begun bhaja
273. Shukto
274. Undhiyu
275. Sev tamatar
276. Pithla
277. Bharli vangi
278. Bagara baingan
279. Avial
280. Cabbage thoran
281. Olan
282. Beans poriyal
283. Mirchi ka salan
284. Aloo chokha
285. Gatte ki sabzi
286. Gobi masala (dry)
287. Aloo shimla mirch
288. Tori sabzi
289. Arbi masala
290. Bhindi fry
291. Tofu bhurji
292. Pineapple raita
293. Onion raita
294. Mint chutney
295. Peanut chutney
296. Banana shake
297. Banana shake without sugar
298. Peanut butter banana shake
299. Protein shake with milk
300. Protein shake with water
301. Protein banana shake
302. Oats banana shake
303. Oats dates shake
304. Dates shake
305. Dates almond shake
306. Cold coffee
307. Cold coffee without sugar
308. Chikoo shake
309. Mango shake
310. Mango shake without sugar
311. Badam milk
312. Badam milk without sugar
313. Chocolate milkshake
314. Strawberry shake
315. Papaya shake
316. Thandai
317. Oats peanut butter banana shake
318. Handvo
319. Muthia
320. Patra
321. Khichu
322. Sabudana vada
323. Misal pav
324. Dabeli
325. Aloo chaat
326. Roasted makhana
327. Murmura bhel
328. Vegetable cutlet
329. Paneer pakora
330. Masala vada
331. Veg hakka noodles
332. Vegetable thukpa
333. Vegetable momos
334. Gobi manchurian
335. Bread pakora
336. Aloo bonda
337. Mirchi bajji
338. Palak pakora
339. Corn chaat
340. Peanut chaat
341. Roasted chana
342. Mishti doi
343. Sandesh
344. Sakkarai pongal
345. Rava kesari
346. Phirni
347. Moong dal halwa
348. Dudhi halwa
349. Date nut ladoo
350. Seviyan kheer
351. Peanut chikki
