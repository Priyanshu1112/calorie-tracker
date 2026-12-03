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
