"""知识蒸馏六问 · 手写数字对照实验。直接运行 python3 kd_digits.py 即可。
依赖为 torch、numpy、scikit-learn。数据随 scikit-learn 提供，全程用 CPU。
标准输出为 CSV，包含每个种子和汇总。教学实验不使用测试集选超参数。
"""
import csv
import platform
import sys

import numpy as np
import sklearn
import torch
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split
from torch import nn
from torch.nn import functional as F


TEMP, ALPHA = 2.0, 0.5
SEEDS = range(10)
MODES = ("CE", "uniform_tail", "shuffled_tail", "KD")


def fit(net, x, y, epochs, soft_target=None):
    optimizer = torch.optim.Adam(net.parameters(), lr=0.01)
    net.train()
    for _ in range(epochs):
        logits = net(x)
        loss = F.cross_entropy(logits, y)
        if soft_target is not None:
            kd = F.kl_div(F.log_softmax(logits / TEMP, dim=1),
                          soft_target, reduction="batchmean")
            loss = (1 - ALPHA) * loss + ALPHA * TEMP**2 * kd
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
    return net.eval()


def make_targets(logits):
    # 最高概率类别由教师选出，可能与真值不同。其他九类的打乱方式逐样本固定。
    soft = (logits / TEMP).softmax(1)
    peak, winner = soft.max(1, keepdim=True)
    tail = torch.arange(soft.shape[1])[None, :] != winner
    uniform = soft.clone()
    values = soft[tail].reshape(len(soft), -1)
    uniform[tail] = values.mean(1, keepdim=True).expand_as(values).reshape(-1)
    rng = torch.Generator().manual_seed(41)
    perm = torch.rand(values.shape, generator=rng).argsort(1)
    shuffled = soft.clone()
    shuffled[tail] = values.gather(1, perm).reshape(-1)
    for target in (uniform, shuffled):
        torch.testing.assert_close(target.sum(1), torch.ones(len(target)))
        torch.testing.assert_close(target.gather(1, winner), peak)
        assert torch.equal(target.argmax(1), winner.squeeze(1))
    torch.testing.assert_close(shuffled.sort(1).values, soft.sort(1).values)
    return dict(CE=None, uniform_tail=uniform, shuffled_tail=shuffled, KD=soft)


def main():
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    x, y = load_digits(return_X_y=True)
    tr, te = train_test_split(np.arange(len(x)), test_size=0.2,
                              stratify=y, random_state=17)
    x = torch.tensor(x / 16, dtype=torch.float32)
    y = torch.tensor(y, dtype=torch.long)
    print("Python", platform.python_version(), "torch", torch.__version__,
          "numpy", np.__version__, "sklearn", sklearn.__version__,
          "train", len(tr), "test", len(te), file=sys.stderr)

    torch.manual_seed(23)
    teacher = nn.Sequential(nn.Linear(64, 128), nn.ReLU(), nn.Linear(128, 64),
                            nn.ReLU(), nn.Linear(64, 10))
    fit(teacher, x[tr], y[tr], epochs=150)
    with torch.no_grad():
        targets = make_targets(teacher(x[tr]))
        top = targets["KD"].max(1).values
        print("Train at T=2: mean top probability %.6f, median %.6f, "
              "above 0.99: %d of %d" % (top.mean(), top.median(), (top > .99).sum(), len(top)),
              file=sys.stderr)
        teacher_correct = int((teacher(x[te]).argmax(1) == y[te]).sum())
        print("Teacher:", teacher_correct, "/", len(te), "parameters:",
              sum(p.numel() for p in teacher.parameters()), file=sys.stderr)
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["seed", *[mode + "_correct" for mode in MODES]])
    rows = []
    for seed in SEEDS:
        row = []
        for mode in MODES:
            torch.manual_seed(seed)  # 四组从完全相同的学生参数出发。
            student = nn.Sequential(nn.Linear(64, 16), nn.ReLU(), nn.Linear(16, 10))
            fit(student, x[tr], y[tr], epochs=100, soft_target=targets[mode])
            with torch.no_grad():
                row.append(int((student(x[te]).argmax(1) == y[te]).sum()))
        rows.append(row)
        writer.writerow([seed, *row])
    print("Student parameters:", sum(p.numel() for p in student.parameters()), file=sys.stderr)
    acc = np.array(rows) * 100 / len(te)
    writer.writerow(["mean_accuracy_pct", *np.round(acc.mean(0), 4)])
    writer.writerow(["sample_sd_pp", *np.round(acc.std(0, ddof=1), 4)])
    writer.writerow(["KD_minus_mode_pp", *np.round((acc[:, -1:] - acc).mean(0), 4)])
    writer.writerow(["KD_wins", *(acc[:, -1:] > acc).sum(0)])
    writer.writerow(["KD_ties", *(acc[:, -1:] == acc).sum(0)])


if __name__ == "__main__":
    main()
